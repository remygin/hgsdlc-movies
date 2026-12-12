// Check the Git object selected for publication, even when the working file is different.
import { execFileSync } from 'node:child_process';

function git(...args) {
  return execFileSync('git',args,{maxBuffer:32*1024*1024});
}
const privatePath = /(?:^|\/)(?:\.local|\.auth|private|output|style-studies|node_modules|\.thumbnails|\.waveform-cache|\.hyperframes)(?:\/|$)|(?:^|\/)(?:\.env(?:\..+)?|(?:storage[-_]?state[^/]*|auth[-_]?state)\.json|admin-password|store-key)$|\.(?:har|key|pem|p12|pfx|mv\.db|sqlite3?|db|bak|dump)$/i;
const media = /\.(?:mp4|webm|mov|m4v|mkv|avi|mpe?g|mxf|ogv|wmv|wave?|aiff?|mp3|m4a|aac|ogg|opus|flac|pcm|png|jpe?g|webp|gif|avif|heic|heif|bmp|tiff?)$/i;
const markers = [
  /-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----/,
  /\b(?:github_pat_[A-Za-z0-9_]{35,}|gh[pousr]_[A-Za-z0-9]{30,}|AKIA[A-Z0-9]{16}|eyJ[A-Za-z0-9_-]{9,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{15,})\b/,
  /https?:\/\/[^\s/@:]+:[^\s/@]{3,}@/i,
  /(?:^|\n)(?:[A-Z0-9_]*(?:API_KEY|SECRET|PASSWORD|ACCESS_TOKEN))\s*=\s*["']?[A-Za-z0-9/+._=-]{12,}/,
];

const reportNames = ['production-report.md','product-capture-quality-report.md','creative-review.md'];
const reportHashes = new Map();

// Only compare public text here. The local release manifest binds it to the actual MP4.
function checkReport(episode,body) {
  if (/file:\/\/|\/(?:Users|home|private|tmp|Volumes)\/|\b[A-Z]:[\\/]/i.test(body)) return 'локальный путь в отчёте';
  if (/\.(?:mp4|webm|mov|m4v|mkv)\b/i.test(body)) return 'ссылка на локальное видео в отчёте';
  const hashes = [...body.matchAll(/^SHA-256 MP4 `([a-f0-9]{64})`$/gm)];
  if (hashes.length !== 1) return 'нужна одна строка SHA-256 MP4';
  const sha = hashes[0][1];
  if (reportHashes.has(episode) && reportHashes.get(episode) !== sha) return 'SHA-256 MP4 отличается от других отчётов эпизода';
  reportHashes.set(episode,sha);
}

function check(file,mode,oid) {
  const review = /^reviews\/(E\d{2,})\/([^/]+)$/.exec(file);
  if (media.test(file)) return 'медиафайл хранится локально';
  if (/^reviews\//i.test(file) && !reportNames.includes(review?.[2])) return 'вне списка открытых отчётов';
  if ((/^episodes\//i.test(file) && file !== 'episodes/README.md') ||
      (file !== '.env.example' && privatePath.test(file))) return 'локальный материал';
  if (!['100644','100755'].includes(mode)) return 'ссылка или вложенный репозиторий';
  if (Number(git('cat-file','-s',oid)) > 8*1024*1024) return 'требуется отдельная проверка крупного файла';
  const raw = git('cat-file','blob',oid);
  if (raw.includes(0)) return 'двоичный материал требует отдельного решения о публикации';
  const body = raw.toString('utf8');
  if (markers.some(rule=>rule.test(body))) return 'возможная учётная информация';
  if (/^version https:\/\/git-lfs\.github\.com\/spec\/v1\r?\n/.test(body)) return 'указатель Git LFS';
  if (review) return checkReport(review[1],body);
  if (file.endsWith('.json')) {
    try {
      const data = JSON.parse(body);
      if (Array.isArray(data?.cookies) && Array.isArray(data?.origins)) return 'Playwright storageState';
    } catch { /* Documents can contain JSON snippets. */ }
  }
}

try {
  const [scope='staged',...extra] = process.argv.slice(2);
  if (!['staged','HEAD'].includes(scope) || extra.length) throw Error('public:check [staged|HEAD]');
  const listing = scope === 'staged' ? git('ls-files','--stage','-z') : git('ls-tree','-r','-z','HEAD');
  const records = listing.toString().split('\0').filter(Boolean);
  let failures = 0;
  for (const record of records) {
    const tab = record.indexOf('\t');
    const file = record.slice(tab+1);
    const [mode,second,third] = record.slice(0,tab).split(' ');
    const reason = scope === 'staged' && third !== '0' ? 'незавершённое слияние' : check(file,mode,scope === 'staged' ? second : third);
    if (reason) { failures++; console.error(JSON.stringify(file) + ' — ' + reason); }
  }
  console.log('Проверено Git-объектов: ' + records.length + ', замечаний: ' + failures);
  if (failures) process.exitCode = 1;
} catch(e) {console.error(e.message);process.exitCode = 1;}
