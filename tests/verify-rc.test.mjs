import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { hashFile, writeJson } from '../tools/episode/files.mjs';
import { root, temp, write } from './helpers/episode.mjs';

function fixture(t) {
  const cwd = temp(t);
  const pkg = path.join(cwd, 'release-candidate');
  const reports = path.join(cwd, 'reviews/E02');
  const manifest = path.join(pkg, 'release-manifest.json');
  fs.mkdirSync(path.join(pkg, 'qa'), { recursive: true });
  fs.mkdirSync(reports, { recursive: true });
  const m = { episode: 'E02', version: 'V8.5', status: 'research-rc', video: 'E02-V8.5-RC.mp4',
    duration: '00:00,133', frames: 4, files: {}, reports: {} };
  for (const name of ['beats.json', 'narration.md', 'script.md', 'max.wav', 'max.vtt', 'max.srt', 'qa/nested.txt']) {
    write(pkg, name, 'fixture ' + name);
    m.files[name] = hashFile(path.join(pkg, name));
  }
  function report(name, text) {
    write(reports, name, text);
    m.reports[name] = hashFile(path.join(reports, name));
  }
  function encode(size = '1920x1080', rate = 48000) {
    const file = path.join(pkg, m.video);
    execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=blue:s=' + size + ':r=30',
      '-f', 'lavfi', '-i', 'anullsrc=r=' + rate, '-t', '0.133333', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', file]);
    m.sha256 = m.files[m.video] = hashFile(file);
    for (const name of ['production-report.md', 'product-capture-quality-report.md', 'creative-review.md']) {
      report(name, m.version + ' · ' + m.duration + '\nSHA-256 MP4 `' + m.sha256 + '`\n');
    }
  }
  encode();
  function check(failure) {
    writeJson(manifest, m);
    const result = spawnSync(process.execPath, [path.join(root, 'tools/e02/verify-rc.mjs'), manifest], { cwd, encoding: 'utf8' });
    assert.equal(result.status, failure ? 1 : 0, result.stderr + result.stdout);
    if (failure) assert.match(result.stderr, failure);
    else assert.ok(result.stdout.includes(m.sha256));
  }
  return { m, pkg, cwd, reports, report, encode, check };
}

test('local RC verification needs no Git and covers nested files and missing inventory entries', t => {
  const { m, pkg, check } = fixture(t);
  check();
  write(pkg, 'qa/nested.txt', 'changed');
  check(/SHA-256.*nested/);
  delete m.files['qa/nested.txt'];
  check(/нет файла.*nested/);
  delete m.files['beats.json'];
  check(/нет файла beats/);
});

test('manifest entries cannot escape the package or follow symlinks', t => {
  const { m, cwd, pkg, check } = fixture(t);
  write(cwd, 'outside.txt', 'outside');
  const outside = path.join(cwd, 'outside.txt');
  for (const name of ['../outside.txt', outside, '..\\outside.txt']) {
    m.files[name] = hashFile(outside);
    check(/путь|вне эпизода/);
    delete m.files[name];
  }
  fs.symlinkSync(cwd, path.join(pkg, 'alias'));
  m.files['alias/outside.txt'] = hashFile(outside);
  check(/Символическая ссылка/);
});

test('external reports must match the file hashes and identify this exact cut', t => {
  const { m, reports, report, check } = fixture(t);
  const name = 'creative-review.md';
  const text = fs.readFileSync(path.join(reports, name), 'utf8');
  write(reports, name, text + 'changed');
  check(/SHA-256.*creative-review/);
  report(name, text.replace(m.sha256, '0'.repeat(64)));
  check(/SHA-256 MP4/);
  report(name, text.replace(m.version, 'V8.5.1'));
  check(/версия/);
  report(name, text.replace(m.duration, '00:00,134'));
  check(/длительность/);
  delete m.reports[name];
  check(/три отчёта/);
});

test('FFprobe validates real frame count, duration and streams even after checksums are refreshed', t => {
  const { m, check, encode } = fixture(t);
  m.frames++;
  check(/число кадров/);
  m.frames--;
  m.duration = '00:00,134';
  encode();
  check(/длительность/);
  m.duration = '00:00,133';
  encode('320x180');
  check(/1920×1080/);
  encode('1920x1080', 44100);
  check(/AAC/);
});
