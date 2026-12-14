import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveGalleryBootStartPath } from './galleryBootStartPath.ts';

test('boot start path skips when remember last folder is off', async () => {
    const result = await resolveGalleryBootStartPath(false, 'C:\\pics', async () => true);
    assert.equal(result.startPath, null);
    assert.equal(result.noticeKey, null);
    assert.equal(result.dropLastFolder, false);
});

test('boot start path uses accessible last folder', async () => {
    const result = await resolveGalleryBootStartPath(
        true,
        'D:\\album',
        async (path) => path === 'D:\\album',
    );
    assert.equal(result.startPath, 'D:\\album');
    assert.equal(result.noticeKey, null);
    assert.equal(result.dropLastFolder, false);
});

test('boot start path notices unavailable folder and drops it', async () => {
    const result = await resolveGalleryBootStartPath(
        true,
        'Z:\\missing',
        async () => false,
    );
    assert.equal(result.startPath, null);
    assert.equal(result.noticeKey, 'gallery.bootLastFolderUnavailable');
    assert.equal(result.dropLastFolder, true);
});

test('boot start path notices failed accessibility check without dropping the path', async () => {
    const result = await resolveGalleryBootStartPath(true, 'C:\\x', async () => {
        throw new Error('ipc');
    });
    assert.equal(result.startPath, null);
    assert.equal(result.noticeKey, 'gallery.bootLastFolderFailed');
    assert.equal(result.dropLastFolder, false);
});
