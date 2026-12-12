use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::time::{Duration, Instant};

use image::codecs::jpeg::JpegEncoder;
use image::RgbImage;

use crate::{cache, metadata, thumbnail};

const SYNTHETIC_COUNT: usize = 1000;
const SYNTHETIC_SIZE: (u32, u32) = (3000, 2000);
const WORKERS: usize = 4;

fn generate(path: &Path) -> Result<Vec<(u32, Vec<u8>)>, String> {
    let bytes = std::fs::read(path).map_err(|err| err.to_string())?;
    let source =
        thumbnail::decode(&bytes, crate::formats::from_path(path)).map_err(|err| err.message)?;
    drop(bytes);
    let rendered = thumbnail::render(source, &[512, 256]).map_err(|err| err.message)?;
    Ok(rendered.tiers)
}

fn legacy_generate(path: &Path) -> Result<Vec<(u32, Vec<u8>)>, String> {
    use image::{DynamicImage, GenericImageView, ImageDecoder, ImageReader, Limits};
    let bytes = std::fs::read(path).map_err(|err| err.to_string())?;
    let mut reader = ImageReader::new(std::io::Cursor::new(&bytes))
        .with_guessed_format()
        .map_err(|err| err.to_string())?;
    reader.limits(Limits::default());
    let mut decoder = reader.into_decoder().map_err(|err| err.to_string())?;
    let orientation = decoder
        .orientation()
        .unwrap_or(image::metadata::Orientation::NoTransforms);
    let mut image = DynamicImage::from_decoder(decoder).map_err(|err| err.to_string())?;
    image.apply_orientation(orientation);
    drop(bytes);
    let mut encoded = Vec::new();
    for tier in [512u32, 256] {
        let (width, height) = image.dimensions();
        if width.max(height) > tier {
            image = image.thumbnail(tier, tier);
        }
        let resized = image.clone();
        let mut out = Vec::new();
        JpegEncoder::new_with_quality(&mut out, 80)
            .encode_image(&resized)
            .map_err(|err| err.to_string())?;
        encoded.push((tier, out));
    }
    Ok(encoded)
}

fn synthetic_jpeg_dir() -> PathBuf {
    let root = std::env::var_os("STITCHVUE_BENCH_DIR")
        .map(PathBuf::from)
        .unwrap_or_else(std::env::temp_dir);
    let dir = root.join("stitchvue-bench-jpeg-3000x2000-v2");
    let marker = dir.join(".complete");
    if marker.is_file() {
        return dir;
    }
    std::fs::create_dir_all(&dir).unwrap();
    let (width, height) = SYNTHETIC_SIZE;
    let next = AtomicUsize::new(0);
    std::thread::scope(|scope| {
        for _ in 0..WORKERS {
            scope.spawn(|| loop {
                let index = next.fetch_add(1, Ordering::Relaxed);
                if index >= SYNTHETIC_COUNT {
                    break;
                }
                let mut seed = 0x9e37_79b9_u32.wrapping_mul(index as u32 + 1);
                let image = RgbImage::from_fn(width, height, |x, y| {
                    seed ^= seed << 13;
                    seed ^= seed >> 17;
                    seed ^= seed << 5;
                    let noise = (seed & 7) as u8;
                    image::Rgb([
                        ((x * 255 / width) as u8).wrapping_add(noise),
                        ((y * 255 / height) as u8).wrapping_add(noise),
                        (((x + y + index as u32 * 7) % 256) as u8) / 2 + noise,
                    ])
                });
                let mut bytes = Vec::new();
                JpegEncoder::new_with_quality(&mut bytes, 90)
                    .encode_image(&image)
                    .unwrap();
                std::fs::write(dir.join(format!("img-{index:04}.jpg")), bytes).unwrap();
            });
        }
    });
    std::fs::write(&marker, b"").unwrap();
    dir
}

fn corpus_files(dir: &Path) -> Vec<PathBuf> {
    let mut files: Vec<PathBuf> = std::fs::read_dir(dir)
        .unwrap()
        .filter_map(|entry| entry.ok().map(|entry| entry.path()))
        .filter(|path| {
            path.is_file() && !path.file_name().unwrap().to_string_lossy().starts_with('.')
        })
        .collect();
    files.sort();
    files
}

fn parallel<T: Send>(files: &[PathBuf], job: impl Fn(&Path) -> T + Sync) -> (Duration, Vec<T>) {
    let next = AtomicUsize::new(0);
    let start = Instant::now();
    let mut results: Vec<(usize, T)> = std::thread::scope(|scope| {
        let handles: Vec<_> = (0..WORKERS)
            .map(|_| {
                scope.spawn(|| {
                    let mut out = Vec::new();
                    loop {
                        let index = next.fetch_add(1, Ordering::Relaxed);
                        let Some(path) = files.get(index) else {
                            break;
                        };
                        out.push((index, job(path)));
                    }
                    out
                })
            })
            .collect();
        handles
            .into_iter()
            .flat_map(|handle| handle.join().unwrap())
            .collect()
    });
    let elapsed = start.elapsed();
    results.sort_by_key(|(index, _)| *index);
    (
        elapsed,
        results.into_iter().map(|(_, value)| value).collect(),
    )
}

fn per_file(total: Duration, count: usize) -> String {
    format!(
        "{:>9.1} ms total {:>7.2} ms/file {:>7.1} files/s",
        total.as_secs_f64() * 1000.0,
        total.as_secs_f64() * 1000.0 / count.max(1) as f64,
        count as f64 / total.as_secs_f64().max(1e-9)
    )
}

#[cfg(windows)]
fn peak_working_set_mb() -> f64 {
    #[repr(C)]
    #[derive(Default)]
    struct Counters {
        cb: u32,
        page_faults: u32,
        peak_working_set: usize,
        working_set: usize,
        quota_peak_paged: usize,
        quota_paged: usize,
        quota_peak_nonpaged: usize,
        quota_nonpaged: usize,
        pagefile: usize,
        peak_pagefile: usize,
    }
    unsafe extern "system" {
        fn GetCurrentProcess() -> *mut core::ffi::c_void;
        fn K32GetProcessMemoryInfo(
            process: *mut core::ffi::c_void,
            counters: *mut Counters,
            cb: u32,
        ) -> i32;
    }
    let mut counters = Counters {
        cb: std::mem::size_of::<Counters>() as u32,
        ..Default::default()
    };
    let ok = unsafe { K32GetProcessMemoryInfo(GetCurrentProcess(), &mut counters, counters.cb) };
    if ok == 0 {
        return 0.0;
    }
    counters.peak_working_set as f64 / (1024.0 * 1024.0)
}

#[cfg(not(windows))]
fn peak_working_set_mb() -> f64 {
    0.0
}

fn run_folder(label: &str, dir: &Path) {
    let files = corpus_files(dir);
    let count = files.len();
    eprintln!("== {label}: {count} files in {}", dir.display());

    let start = Instant::now();
    let view = crate::scanner::browse(Some(&dir.to_string_lossy())).unwrap();
    eprintln!(
        "discovery      {}  ({} listed)",
        per_file(start.elapsed(), count),
        view.images.len()
    );

    let start = Instant::now();
    let mut meta_failed = 0;
    for path in &files {
        if metadata::read_header(path).is_err() {
            meta_failed += 1;
        }
    }
    eprintln!(
        "metadata 1x    {}  failed {meta_failed}",
        per_file(start.elapsed(), count)
    );

    let first = files.iter().take(24).cloned().collect::<Vec<_>>();
    let (elapsed, _) = parallel(&first, |path| generate(path).map(|tiers| tiers.len()));
    eprintln!(
        "first 24 thumbs {:>8.1} ms ({WORKERS} workers)",
        elapsed.as_secs_f64() * 1000.0
    );

    let thumbs_dir =
        std::env::temp_dir().join(format!("stitchvue-bench-thumbs-{}", std::process::id()));
    std::fs::create_dir_all(&thumbs_dir).unwrap();
    let (elapsed, results) = parallel(&files, |path| generate(path));
    let failed = results.iter().filter(|result| result.is_err()).count();
    eprintln!(
        "uncached {WORKERS}x    {}  failed {failed}",
        per_file(elapsed, count)
    );
    eprintln!("peak working set {:.0} MB", peak_working_set_mb());

    let conn = rusqlite::Connection::open_in_memory().unwrap();
    crate::database::migrate(&conn).unwrap();
    for (index, (path, result)) in files.iter().zip(results).enumerate() {
        let Ok(tiers) = result else {
            continue;
        };
        let source = path.to_string_lossy();
        for (tier, bytes) in tiers {
            let dest = thumbs_dir.join(format!("{index}-{tier}.jpg"));
            std::fs::write(&dest, &bytes).unwrap();
            cache::save_thumb(
                &conn,
                &source,
                1,
                1,
                1,
                1,
                1,
                tier,
                &dest.to_string_lossy(),
                bytes.len() as i64,
            )
            .unwrap();
        }
    }
    let start = Instant::now();
    let mut hits = 0;
    for path in &files {
        let source = path.to_string_lossy();
        for tier in [256u32, 512] {
            if matches!(cache::cached_thumb(&conn, &source, 1, 1, tier), Ok(Some(_))) {
                hits += 1;
            }
        }
    }
    eprintln!(
        "cached lookup  {}  hits {hits}",
        per_file(start.elapsed(), count)
    );
    let _ = std::fs::remove_dir_all(&thumbs_dir);
}

#[test]
#[ignore = "A/B of the pre-Stage-2 JPEG path against the current one"]
fn bench_jpeg_ab() {
    let files = corpus_files(&synthetic_jpeg_dir());
    let files = &files[..files.len().min(400)];
    for round in 0..3 {
        let (legacy, _) = parallel(files, |path| legacy_generate(path).map(|tiers| tiers.len()));
        let (current, _) = parallel(files, |path| generate(path).map(|tiers| tiers.len()));
        eprintln!(
            "round {round}: legacy {:.2} ms/file, current {:.2} ms/file ({:+.1}%)",
            legacy.as_secs_f64() * 1000.0 / files.len() as f64,
            current.as_secs_f64() * 1000.0 / files.len() as f64,
            (current.as_secs_f64() / legacy.as_secs_f64() - 1.0) * 100.0
        );
    }
}

#[test]
#[ignore = "open diagnosis: 2000 tiny JPEGs plus one 1920x1080, not a user library"]
fn bench_open_2000_tiny() {
    let root = std::env::temp_dir().join(format!("stitchvue-open-2000-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&root);
    std::fs::create_dir_all(&root).unwrap();
    let small = RgbImage::from_fn(64, 48, |x, y| image::Rgb([(x * 4) as u8, (y * 5) as u8, 40]));
    let mut small_bytes = Vec::new();
    JpegEncoder::new_with_quality(&mut small_bytes, 85)
        .encode_image(&small)
        .unwrap();
    for index in 0..2_000 {
        std::fs::write(root.join(format!("img-{index:04}.jpg")), &small_bytes).unwrap();
    }
    let large = RgbImage::from_fn(1920, 1080, |x, y| {
        image::Rgb([
            (x % 256) as u8,
            (y % 256) as u8,
            ((x + y) % 256) as u8,
        ])
    });
    let mut large_bytes = Vec::new();
    JpegEncoder::new_with_quality(&mut large_bytes, 85)
        .encode_image(&large)
        .unwrap();
    let large_path = root.join("large-1920x1080.jpg");
    std::fs::write(&large_path, &large_bytes).unwrap();

    crate::scanner::drop_listing_cache(&root);
    let start = Instant::now();
    let view = crate::scanner::list_directory(&root).unwrap();
    eprintln!(
        "open list cold {:.2} ms, files {}",
        start.elapsed().as_secs_f64() * 1000.0,
        view.images.len()
    );
    let start = Instant::now();
    let warm = crate::scanner::list_directory(&root).unwrap();
    eprintln!(
        "open list warm {:.2} ms, files {}",
        start.elapsed().as_secs_f64() * 1000.0,
        warm.images.len()
    );

    let start = Instant::now();
    let mut header_failed = 0usize;
    for image in &view.images {
        if metadata::read_header(Path::new(&image.path)).is_err() {
            header_failed += 1;
        }
    }
    eprintln!(
        "headers sequential {:.2} ms, files {}, failed {header_failed}",
        start.elapsed().as_secs_f64() * 1000.0,
        view.images.len()
    );

    let first: Vec<PathBuf> = view
        .images
        .iter()
        .filter(|image| !image.name.starts_with("large-"))
        .take(24)
        .map(|image| PathBuf::from(&image.path))
        .collect();
    let (elapsed, results) = parallel(&first, |path| generate(path).map(|tiers| tiers.len()));
    let thumb_failed = results.iter().filter(|result| result.is_err()).count();
    eprintln!(
        "first 24 tiny thumbs {:.2} ms ({WORKERS} workers), failed {thumb_failed}",
        elapsed.as_secs_f64() * 1000.0
    );

    let start = Instant::now();
    let header = metadata::read_header(&large_path);
    eprintln!(
        "one 1920x1080 header {:.2} ms, ok {}",
        start.elapsed().as_secs_f64() * 1000.0,
        header.is_ok()
    );
    let start = Instant::now();
    let thumb = generate(&large_path);
    eprintln!(
        "one 1920x1080 thumbs 512+256 {:.2} ms, ok {}",
        start.elapsed().as_secs_f64() * 1000.0,
        thumb.is_ok()
    );
    let mut large_paths = Vec::with_capacity(24);
    for index in 0..24 {
        let path = root.join(format!("screen-{index:02}.jpg"));
        std::fs::write(&path, &large_bytes).unwrap();
        large_paths.push(path);
    }
    let (elapsed, results) = parallel(&large_paths, |path| generate(path).map(|tiers| tiers.len()));
    let screen_failed = results.iter().filter(|result| result.is_err()).count();
    eprintln!(
        "first 24 of 1920x1080 thumbs {:.2} ms ({WORKERS} workers), failed {screen_failed}",
        elapsed.as_secs_f64() * 1000.0
    );
    let _ = std::fs::remove_dir_all(&root);
}

fn normalized_key(path: &Path) -> String {
    let text = path.to_string_lossy().replace('/', "\\");
    let text = text.strip_prefix(r"\\?\").unwrap_or(&text);
    text.trim_end_matches('\\').to_ascii_lowercase()
}

fn source_in_folder(source: &str, folder_key: &str) -> bool {
    let key = normalized_key(Path::new(source));
    key == folder_key || key.starts_with(&format!("{folder_key}\\"))
}

fn path_is_inside(child: &Path, parent: &Path) -> bool {
    let child_key = normalized_key(child);
    let parent_key = normalized_key(parent);
    child_key == parent_key || child_key.starts_with(&format!("{parent_key}\\"))
}

/// Сбрасывает кэш миниатюр и размеров только для этой папки.
/// Файлы удаляются лишь из каталога кэша приложения, не из папки с фотографиями.
fn clear_app_cache_for_folder(folder: &Path) -> Result<(), String> {
    let cache_root = crate::database::app_dir().join("cache");
    let folder_key = normalized_key(folder);
    let cache_key = normalized_key(&cache_root);
    if path_is_inside(folder, &cache_root) || path_is_inside(&cache_root, folder) {
        return Err("отказ: кэш приложения и папка замера пересекаются".to_string());
    }
    let db_path = crate::database::app_dir().join("stitchvue.db");
    if !db_path.is_file() {
        eprintln!("app database is absent; thumbnail cache was not cleared");
        return Ok(());
    }
    let conn = rusqlite::Connection::open(&db_path).map_err(|err| err.to_string())?;
    conn.busy_timeout(Duration::from_secs(2))
        .map_err(|err| err.to_string())?;
    let mut statement = conn
        .prepare("SELECT source_path, thumbnail_path FROM thumbnail_cache")
        .map_err(|err| err.to_string())?;
    let thumbs = statement
        .query_map([], |row| Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?)))
        .map_err(|err| err.to_string())?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|err| err.to_string())?;
    drop(statement);
    let mut removed_files = 0usize;
    let mut removed_thumbs = 0usize;
    for (source, thumb) in thumbs {
        if !source_in_folder(&source, &folder_key) {
            continue;
        }
        let thumb_path = PathBuf::from(&thumb);
        if path_is_inside(&thumb_path, &cache_root) {
            if std::fs::remove_file(&thumb_path).is_ok() {
                removed_files += 1;
            }
        } else {
            eprintln!(
                "skipped thumbnail outside the app cache: {}",
                thumb_path.display()
            );
        }
        conn.execute(
            "DELETE FROM thumbnail_cache WHERE source_path = ?1 AND thumbnail_path = ?2",
            rusqlite::params![source, thumb],
        )
        .map_err(|err| err.to_string())?;
        removed_thumbs += 1;
    }
    let mut removed_meta = 0usize;
    for table in ["image_meta", "decode_fail"] {
        let mut statement = conn
            .prepare(&format!("SELECT source_path FROM {table}"))
            .map_err(|err| err.to_string())?;
        let sources = statement
            .query_map([], |row| row.get::<_, String>(0))
            .map_err(|err| err.to_string())?
            .collect::<Result<Vec<_>, _>>()
            .map_err(|err| err.to_string())?;
        drop(statement);
        for source in sources {
            if !source_in_folder(&source, &folder_key) {
                continue;
            }
            conn.execute(
                &format!("DELETE FROM {table} WHERE source_path = ?1"),
                rusqlite::params![source],
            )
            .map_err(|err| err.to_string())?;
            removed_meta += 1;
        }
    }
    eprintln!(
        "cleared app cache for folder: thumbnail rows {removed_thumbs}, thumbnail files {removed_files}, meta rows {removed_meta}"
    );
    Ok(())
}

#[cfg(windows)]
fn purge_os_file_cache() -> Result<(), String> {
    use std::ffi::c_void;
    #[repr(C)]
    struct Luid {
        low: u32,
        high: i32,
    }
    #[repr(C)]
    struct LuidAndAttributes {
        luid: Luid,
        attributes: u32,
    }
    #[repr(C)]
    struct TokenPrivileges {
        count: u32,
        privileges: LuidAndAttributes,
    }
    #[link(name = "advapi32")]
    extern "system" {
        fn OpenProcessToken(
            process: *mut c_void,
            access: u32,
            token: *mut *mut c_void,
        ) -> i32;
        fn LookupPrivilegeValueW(system: *const u16, name: *const u16, luid: *mut Luid) -> i32;
        fn AdjustTokenPrivileges(
            token: *mut c_void,
            disable: i32,
            new_state: *const TokenPrivileges,
            length: u32,
            previous: *mut c_void,
            return_length: *mut u32,
        ) -> i32;
        fn GetCurrentProcess() -> *mut c_void;
        fn CloseHandle(handle: *mut c_void) -> i32;
    }
    #[link(name = "ntdll")]
    extern "system" {
        fn NtSetSystemInformation(class: u32, info: *mut u32, length: u32) -> i32;
    }
    const TOKEN_ADJUST_PRIVILEGES: u32 = 0x0020;
    const TOKEN_QUERY: u32 = 0x0008;
    const SE_PRIVILEGE_ENABLED: u32 = 0x0002;
    const SYSTEM_MEMORY_LIST_INFORMATION: u32 = 80;
    const MEMORY_PURGE_STANDBY_LIST: u32 = 4;
    unsafe {
        let mut token = std::ptr::null_mut();
        if OpenProcessToken(
            GetCurrentProcess(),
            TOKEN_ADJUST_PRIVILEGES | TOKEN_QUERY,
            &mut token,
        ) == 0
        {
            return Err("не удалось открыть токен процесса".to_string());
        }
        let name: Vec<u16> = "SeProfileSingleProcessPrivilege"
            .encode_utf16()
            .chain(std::iter::once(0))
            .collect();
        let mut luid = Luid { low: 0, high: 0 };
        let looked = LookupPrivilegeValueW(std::ptr::null(), name.as_ptr(), &mut luid);
        let privileges = TokenPrivileges {
            count: 1,
            privileges: LuidAndAttributes {
                luid,
                attributes: SE_PRIVILEGE_ENABLED,
            },
        };
        let adjusted = if looked == 0 {
            0
        } else {
            AdjustTokenPrivileges(
                token,
                0,
                &privileges,
                0,
                std::ptr::null_mut(),
                std::ptr::null_mut(),
            )
        };
        let _ = CloseHandle(token);
        if looked == 0 || adjusted == 0 {
            return Err("нет права очистить файловый кэш Windows".to_string());
        }
        let mut command = MEMORY_PURGE_STANDBY_LIST;
        let status = NtSetSystemInformation(
            SYSTEM_MEMORY_LIST_INFORMATION,
            &mut command,
            std::mem::size_of_val(&command) as u32,
        );
        if status != 0 {
            return Err(format!("файловый кэш Windows не сброшен, статус {status:#x}"));
        }
    }
    Ok(())
}

#[cfg(not(windows))]
fn purge_os_file_cache() -> Result<(), String> {
    Err("сброс файлового кэша системы доступен только в Windows".to_string())
}

/// Только чтение каталога из `STITCHVUE_OPEN_DIR`. В эту папку ничего не пишется.
#[test]
#[ignore = "read-only open timing; set STITCHVUE_OPEN_DIR; never writes there"]
fn bench_open_readonly_dir() {
    let Some(dir) = std::env::var_os("STITCHVUE_OPEN_DIR") else {
        eprintln!("STITCHVUE_OPEN_DIR is unset; no folder was opened");
        return;
    };
    let root = PathBuf::from(dir);
    match clear_app_cache_for_folder(&root) {
        Ok(()) => {}
        Err(err) => eprintln!("app cache clear: {err}"),
    }
    match purge_os_file_cache() {
        Ok(()) => eprintln!("os file cache purged"),
        Err(err) => eprintln!("os file cache: {err}"),
    }
    crate::scanner::drop_listing_cache(&root);
    let start = Instant::now();
    let view = crate::scanner::list_directory(&root).expect("list directory");
    eprintln!(
        "readonly list cold {:.2} ms, images {}, folders {}, other files {}",
        start.elapsed().as_secs_f64() * 1000.0,
        view.images.len(),
        view.folders.len(),
        view.unsupported_file_count
    );

    let start = Instant::now();
    let mut header_failed = 0usize;
    for image in &view.images {
        if metadata::read_header(Path::new(&image.path)).is_err() {
            header_failed += 1;
        }
    }
    eprintln!(
        "readonly headers cold {:.2} ms, files {}, failed {header_failed}",
        start.elapsed().as_secs_f64() * 1000.0,
        view.images.len()
    );

    let first: Vec<PathBuf> = view
        .images
        .iter()
        .take(24)
        .map(|image| PathBuf::from(&image.path))
        .collect();
    let (elapsed, results) = parallel(&first, |path| generate(path).map(|tiers| tiers.len()));
    let thumb_failed = results.iter().filter(|result| result.is_err()).count();
    eprintln!(
        "readonly first 24 thumbs cold {:.2} ms ({WORKERS} workers), files {}, failed {thumb_failed}",
        elapsed.as_secs_f64() * 1000.0,
        first.len()
    );
}

#[test]
#[ignore = "format pipeline benchmark"]
fn bench_formats() {
    run_folder("synthetic JPEG 3000x2000", &synthetic_jpeg_dir());
    if let Some(corpus) = std::env::var_os("STITCHVUE_CORPUS") {
        for dir in std::env::split_paths(&corpus) {
            run_folder("corpus", &dir);
        }
    }
}
