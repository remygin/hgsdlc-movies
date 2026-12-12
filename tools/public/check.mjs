// Check the Git object selected for publication, even when the working file is different.
import { execFileSync } from 'node:child_process';

function git(...args) {
  return execFileSync('git',args,{maxBuffer:32*1024*1024});
}
const privatePath = /(?:^|\/)(?:\.local|\.auth|private|output|style-studies|node_modules|\.thumbnails|\.waveform-cache|\.hyperframes)(?:\/|$)|(?:^|\/)(?:\.env(?:\..+)?|(?:storage[-_]?state[^/]*|auth[-_]?state)\.json|admin-password|store-key)$|\.(?:png|jpe?g|gif|webp|mov|mp[34]|webm|m4a|aiff?|wav|har|key|pem|p12|pfx|mv\.db|sqlite3?|db|bak|dump)$/i;
const markers = [
  /-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----/,
  /\b(?:github_pat_[A-Za-z0-9_]{35,}|gh[pousr]_[A-Za-z0-9]{30,}|AKIA[A-Z0-9]{16}|eyJ[A-Za-z0-9_-]{9,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{15,})\b/,
  /https?:\/\/[^\s/@:]+:[^\s/@]{3,}@/i,
  /(?:^|\n)(?:[A-Z0-9_]*(?:API_KEY|SECRET|PASSWORD|ACCESS_TOKEN))\s*=\s*["']?[A-Za-z0-9/+._=-]{12,}/,
];

const reportNames = ['production-report.md','product-capture-quality-report.md','creative-review.md'];
const previews = new Map();
const reports = new Map();
const lfsPointer = /^version https:\/\/git-lfs\.github\.com\/spec\/v1\noid sha256:([a-f0-9]{64})\nsize [1-9]\d*\n$/;

function check(file,mode,oid) {
  const review = /^reviews\/(E\d{2,})\/([^/]+)$/.exec(file);
  const preview = review?.[2] === 'preview.mp4';
  if (file.startsWith('reviews/') && !preview && !reportNames.includes(review?.[2])) return 'вне комплекта для просмотра';
  if ((file.startsWith('episodes/') && file !== 'episodes/README.md') ||
      (file !== '.env.example' && !preview && privatePath.test(file))) return 'локальный материал';
  if (!['100644','100755'].includes(mode)) return 'ссылка или вложенный репозиторий';
  if (Number(git('cat-file','-s',oid)) > 8*1024*1024) return 'требуется отдельная проверка крупного файла';
  const raw = git('cat-file','blob',oid);
  if (raw.includes(0)) return 'двоичный материал требует отдельного решения о публикации';
  const body = raw.toString('utf8');
  if (markers.some(rule=>rule.test(body))) return 'возможная учётная информация';
  if (preview) {
    const pointer = lfsPointer.exec(body);
    if (!pointer) return 'для preview.mp4 нужен указатель Git LFS';
    previews.set(review[1],pointer[1]);
  } else if (review) {
    reports.set(file,body);
  }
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
  for (const [episode,sha] of previews) {
    for (const name of reportNames) {
      const file = 'reviews/' + episode + '/' + name;
      if (!reports.get(file)?.includes('`' + sha + '`')) {
        console.error(file + ' — нет отчёта с SHA-256 текущего preview.mp4');
        failures++;
      }
    }
  }
  console.log('Проверено Git-объектов: ' + records.length + ', замечаний: ' + failures);
  if (failures) process.exitCode = 1;
} catch(e) {console.error(e.message);process.exitCode = 1;}
