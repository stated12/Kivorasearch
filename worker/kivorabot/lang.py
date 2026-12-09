"""Simple language detection: dominant script, then a small stopword heuristic. Returns an ISO 639-1 code or None."""
import re

SCRIPTS = [  # (name, lo, hi)
    ("deva", 0x0900, 0x097F), ("beng", 0x0980, 0x09FF), ("guru", 0x0A00, 0x0A7F), ("gujr", 0x0A80, 0x0AFF),
    ("orya", 0x0B00, 0x0B7F), ("taml", 0x0B80, 0x0BFF), ("telu", 0x0C00, 0x0C7F), ("knda", 0x0C80, 0x0CFF),
    ("mlym", 0x0D00, 0x0D7F), ("arab", 0x0600, 0x06FF), ("arab", 0x0750, 0x077F),
]
SCRIPT_LANG = {"beng": "bn", "guru": "pa", "gujr": "gu", "orya": "or", "taml": "ta", "telu": "te", "knda": "kn", "mlym": "ml"}
EN = set("the and of to in is that for it with as are on was be by this at from or an have not but they you which their has will can".split())
HI = set("है और के की में से को का यह पर हैं नहीं एक भी कि था इस लिए करने".split())
MR = set("आहे आणि च या मध्ये हे ते काय नाही आम्ही केले होते साठी".split())
NE = set("छ र को मा हो यो गर्न लागि पनि भएको हुन्छ".split())
UR = set("ہے اور کے کی میں سے کو کا یہ پر ہیں نہیں ایک بھی کہ تھا اس".split())
KNOWN = {"en", "hi", "mr", "ne", "ur", "bn", "pa", "gu", "or", "ta", "te", "kn", "ml", "sa", "as"}
_word = re.compile(r"[^\s.,;:!?\"'()\[\]{}|।॥/\-–—0-9]+")


def _script_of(ch):
    o = ord(ch)
    for name, lo, hi in SCRIPTS:
        if lo <= o <= hi:
            return name
    return "latn" if ch.isascii() or 0x00C0 <= o <= 0x024F else "other"


def detect(text, hint=None):
    text = (text or "")[:20000]
    hint = (hint or "").lower().split("-")[0].split("_")[0] or None
    hint = hint if hint in KNOWN else None
    counts = {}
    for ch in text:
        if ch.isalpha():
            s = _script_of(ch)
            counts[s] = counts.get(s, 0) + 1
    total = sum(counts.values())
    if total < 20:
        return hint
    words = [w.lower() for w in _word.findall(text)]
    top, n = max(counts.items(), key=lambda kv: kv[1])
    if top == "latn":
        hits = sum(1 for w in words if w in EN)
        if hits >= 3 and hits / max(len(words), 1) >= 0.10:
            return "en"
        return hint
    if n / total < 0.3:
        return hint
    if top == "deva":
        sc = {"hi": sum(w in HI for w in words), "mr": sum(w in MR for w in words), "ne": sum(w in NE for w in words)}
        best = max(sc, key=sc.get)
        if sc[best] > 0 and sc[best] >= sc["hi"]:
            return best
        return hint if hint in ("hi", "mr", "ne", "sa") else "hi"
    if top == "arab":
        if sum(w in UR for w in words) > 0:
            return "ur"
        return hint if hint in ("ur",) else None
    return SCRIPT_LANG.get(top, hint)
