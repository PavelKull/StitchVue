# StitchVue user guide

StitchVue is a Windows gallery for local photo folders. It displays images from the folder you open and lets you navigate its subfolders. Opening a folder for browsing does not copy or move its photos. **Favorites** and **Deleted** are explicit file operations; read [where they put files](#favorites-deleted-and-file-locations) before using them.

## Install and open a folder

1. Download the NSIS `.exe` from the [latest GitHub release](https://github.com/PavelKull/StitchVue/releases/latest) and run it on 64-bit Windows 10 or later.
2. StitchVue needs Microsoft Edge WebView2. When it is missing, the default [Tauri installer mode](https://v2.tauri.app/distribute/windows-installer/#webview2-installation-options) downloads the WebView2 bootstrapper, so that step needs internet access.
3. Launch StitchVue and click **Open** to choose a folder. You can also drop a folder or a supported image from Windows Explorer onto the app. Dropping an image opens its containing folder and opens that image in the viewer.

The gallery shows images directly inside the chosen folder. It lists subfolders for navigation but does not combine their images into one recursive view. A folder can take longer to fill on its first visit while thumbnails are decoded; subsequent visits can reuse the cache.

## Browse and view

- Choose **Mosaic** (uncropped rows), **Grid** (square cropped tiles), or **Columns** (equal-width columns) in the bottom bar.
- Use **Name** or **Date** to sort. Date means the file's **last modification time**, not the EXIF capture date. The initial order is filename ascending.
- Open an image to use the viewer. Its clockwise rotation changes the displayed orientation recorded by StitchVue; it does not rewrite the original image bytes.
- Select several tiles to use the available batch actions. The app may request confirmation for file moves or when a favorite's original cannot be verified.
- In **Settings**, choose the interface language (English, Russian, German, or Simplified Chinese), default layout, thumbnail size, and cache settings. **Settings → Performance** displays cache usage and offers cache limit, retention, and clearing controls.

## Supported files

StitchVue recognizes files by extension when listing a folder. A recognized extension does not guarantee that every file variant or camera model can be decoded; damaged files can fail too.

| Family | Recognized extensions |
|--------|-----------------------|
| JPEG | `.jpg`, `.jpeg`, `.jfif`, `.jpe` |
| PNG, WebP, GIF | `.png`, `.webp`, `.gif` |
| BMP, TIFF | `.bmp`, `.dib`, `.tif`, `.tiff` |
| Other common images | `.ico`, `.tga`, `.hdr`, `.pnm`, `.pbm`, `.pgm`, `.ppm`, `.qoi` |
| HEIC / HEIF | `.heic`, `.heics`, `.heif`, `.heifs`, `.hif` |
| AVIF | `.avif`, `.avifs` |
| Camera RAW | `.dng`, `.cr2`, `.cr3`, `.crw`, `.nef`, `.nrw`, `.arw`, `.sr2`, `.srf`, `.raf`, `.orf`, `.rw2`, `.pef`, `.srw`, `.3fr`, `.ari`, `.dcr`, `.erf`, `.kdc`, `.mef`, `.mos`, `.mrw`, `.iiq`, `.x3f` |

The decoders have safety limits: HEIC/HEIF images over 80 megapixels and AVIF images over 64 megapixels are rejected; the common decoder limits width and height to 16,384 pixels. A viewer preview can also be smaller than the source image. These limits and format handling can change in later releases.

## Favorites, Deleted, and file locations

StitchVue has two distinct storage areas:

| Location | Contents |
|----------|----------|
| `%LOCALAPPDATA%\StitchVue\` | `stitchvue.db` with library/cache metadata and generated thumbnail/viewer cache; no Favorites or Deleted photo folder. |
| The folder opened in StitchVue | Your originals, plus service folders created when you use file actions: `Избранное` (Favorites copies) and `Удаленное` (Deleted originals). If the Favorites name is occupied, StitchVue can use `Избранная` instead. |

Interface preferences are saved locally by the embedded webview. Clearing the thumbnail cache in **Settings → Performance** is different from deleting a photo or service folder.

**Add to Favorites** copies the selected image into a managed service folder within the opened folder. The original remains in place. **Move to Deleted** moves the selected original to the local `Удаленное` folder. Open **Deleted** in StitchVue and use **Restore** to move it back. If the original folder is unavailable or a filename is taken, the app can ask you to select another folder or name.

**Remove from Favorites** removes the managed copy. Depending on the state of the original and copy, StitchVue may move the copy to the Windows Recycle Bin or ask you to choose how to keep or relocate it. There is currently **no working in-app Undo** for a removed favorite copy. If it was sent to the Windows Recycle Bin, recover it there. This is different from restoring a photo from StitchVue's local **Deleted** folder.

Do not treat either Favorites or Deleted as a backup. Keep a separate backup of irreplaceable photos and review any confirmation dialog before a file operation.

## Updates and network access

The app checks the [latest GitHub Release](https://github.com/PavelKull/StitchVue/releases/latest) for a signed update on startup. You can also use **Settings → About → Check for updates**. It does not start installation until you choose **Update**. If the update check is unavailable, download the current NSIS installer from GitHub Releases.

Buttons for GitHub issues or other support links open their destinations in your browser. The gallery itself works with local folders; this guide does not claim that every network or privacy property of the application has been independently audited.

## Troubleshooting

| Symptom | Check |
|---------|-------|
| A subfolder's photos are not in the current grid | Open the subfolder in StitchVue; browsing is not recursive. |
| A file is not listed | Check its extension against [Supported files](#supported-files). |
| A listed file has no preview | The file may be damaged, use an unsupported codec variant, or exceed a decoder limit. Include its format and a reproducible sample in a bug report only if you are comfortable sharing it. |
| The installer cannot set up WebView2 offline | Install the [WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/) with network access first, or rerun the StitchVue installer online. |
| A photo cannot be restored to its original path | Follow the app's prompt to choose another folder or a different filename. |
| Update check fails | Check access to GitHub Releases. The [latest installer](https://github.com/PavelKull/StitchVue/releases/latest) is available for manual installation. |

For help, see [Support](../SUPPORT.md). For a bug, use [GitHub Issues](https://github.com/PavelKull/StitchVue/issues/new) and include the StitchVue version, Windows version, file format, and steps to reproduce.
