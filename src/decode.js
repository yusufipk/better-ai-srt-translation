// Reads the bytes of a subtitle file, shared by the browser app (loaded as a
// classic script before app.js) and both CLIs (loaded through require).

// The Turkish letters outside ASCII, in windows-1254.
const TURKISH_BYTES = new Set([0xC7, 0xD6, 0xDC, 0xD0, 0xDD, 0xDE, 0xE7, 0xF6, 0xFC, 0xF0, 0xFD, 0xFE]);
const DOTLESS_I = 0xFD;

// Turkish text has a dotless i in almost every sentence, and few other letters
// above 0xC0 (the circumflex in hâlâ). Damaged UTF-8 files and the legacy
// encodings of other languages rarely look like this.
function looksTurkish(bytes) {
    const letters = bytes.filter(byte => byte >= 0xC0);
    return letters.includes(DOTLESS_I) && letters.filter(byte => TURKISH_BYTES.has(byte)).length >= letters.length * 0.8;
}

// UTF-8 unless the file says or shows otherwise: a UTF-16 byte order mark, or
// bytes that are not UTF-8 and read as Turkish windows-1254. Any other legacy
// encoding cannot be told apart safely, so its letters become U+FFFD. A byte
// order mark stays in the text as U+FEFF.
function decodeSubtitle(bytes) {
    const decode = (encoding, fatal = false) => new TextDecoder(encoding, { fatal, ignoreBOM: true }).decode(bytes);
    if (bytes[0] === 0xFF && bytes[1] === 0xFE) return decode('utf-16le');
    if (bytes[0] === 0xFE && bytes[1] === 0xFF) return decode('utf-16be');
    try {
        return decode('utf-8', true);
    } catch {
        return decode(looksTurkish(bytes) ? 'windows-1254' : 'utf-8');
    }
}

if (typeof module === 'object' && module.exports) {
    module.exports = { decodeSubtitle };
}
