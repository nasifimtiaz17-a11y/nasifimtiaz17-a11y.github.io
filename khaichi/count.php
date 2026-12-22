<?php
// Anonymous daily counts for /khaichi/ and the home page. Stores numbers only: no names, no IPs, no list of places.
// The data file lives next to public_html, not inside it, so a new deployment never touches it.
declare(strict_types=1);
const KEY_HASH = 'e458195ea48fa5ecc5d0ed6970b6b01d30bff11b9033a68a5f0a1470c1ede40f'; // sha256 of a long random key; the key itself is not in this repository
const EVENTS = ['open', 'day', 'new', 'tick', 'card'];

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, private');
header('X-Robots-Tag: noindex');

function done(int $code, array $body): never { http_response_code($code); echo json_encode($body); exit; }

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') done(405, ['error' => 'method']);
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '' && parse_url($origin, PHP_URL_HOST) !== parse_url('http://' . ($_SERVER['HTTP_HOST'] ?? ''), PHP_URL_HOST)) done(403, ['error' => 'origin']);
$in = json_decode((string) file_get_contents('php://input', false, null, 0, 2000), true);
if (!is_array($in)) done(400, ['error' => 'body']);

$dir = dirname(rtrim((string) $_SERVER['DOCUMENT_ROOT'], '/')) . '/khaichi-data';
$file = "$dir/" . (($in['s'] ?? '') === 'home' ? 'home.json' : 'counts.json');
if (!is_dir($dir) && !@mkdir($dir, 0700, true) && !is_dir($dir)) done(500, ['error' => 'storage']);

$load = function () use ($file): array {
    if (!is_file($file)) return ['since' => null, 'days' => []];
    $d = json_decode((string) file_get_contents($file), true);
    if (!is_array($d) || !isset($d['days'])) done(500, ['error' => 'data']); // never overwrite a file we can't read
    return $d;
};

if (isset($in['key'])) {
    if (!is_string($in['key']) || !hash_equals(KEY_HASH, hash('sha256', $in['key']))) { usleep(400000); done(403, ['error' => 'key']); }
    $d = $load();
    $now = new DateTime('now', new DateTimeZone('Asia/Dhaka'));
    done(200, ['since' => $d['since'], 'today' => $now->format('Y-m-d'), 'time' => $now->format('H:i'), 'days' => (object) $d['days']]);
}

if (preg_match('/bot|crawl|spider|slurp|preview|facebookexternalhit|headless/i', $_SERVER['HTTP_USER_AGENT'] ?? '')) done(200, ['ok' => true, 'skipped' => true]);
$ev = array_values(array_unique(array_filter(is_array($in['e'] ?? null) ? $in['e'] : [], fn($x) => in_array($x, EVENTS, true))));
if (!$ev) done(400, ['error' => 'event']);

$lock = @fopen("$dir/lock", 'c');
if (!$lock || !flock($lock, LOCK_EX)) done(500, ['error' => 'lock']);
$d = $load();
$day = (new DateTime('now', new DateTimeZone('Asia/Dhaka')))->format('Y-m-d');
$d['since'] ??= $day;
foreach ($ev as $x) $d['days'][$day][$x] = ($d['days'][$day][$x] ?? 0) + 1;
$tmp = "$file.tmp";
$ok = file_put_contents($tmp, json_encode($d)) !== false && rename($tmp, $file);
flock($lock, LOCK_UN);
done($ok ? 200 : 500, ['ok' => $ok]);
