from typing import List, Tuple
import logging
import re

logger = logging.getLogger(__name__)

try:
    from langdetect import detect_langs, LangDetectException  # type: ignore
    HAS_LANGDETECT = True
except ImportError:
    HAS_LANGDETECT = False

SUPPORTED_LANGUAGES = {
    "en": "English",
    "te": "Telugu",
    "hi": "Hindi",
    "ta": "Tamil",
    "kn": "Kannada",
    "ml": "Malayalam",
    "bn": "Bengali",
    "mr": "Marathi",
    "gu": "Gujarati",
    "pa": "Punjabi",
}

SCRIPT_RANGES = [
    ("te", re.compile(r"[\u0C00-\u0C7F]")),  # Telugu
    ("ta", re.compile(r"[\u0B80-\u0BFF]")),  # Tamil
    ("kn", re.compile(r"[\u0C80-\u0CFF]")),  # Kannada
    ("ml", re.compile(r"[\u0D00-\u0D7F]")),  # Malayalam
    ("bn", re.compile(r"[\u0980-\u09FF]")),  # Bengali
    ("gu", re.compile(r"[\u0A80-\u0AFF]")),  # Gujarati
    ("pa", re.compile(r"[\u0A00-\u0A7F]")),  # Gurmukhi / Punjabi
    ("hi", re.compile(r"[\u0900-\u097F]")),  # Devanagari (Hindi/Marathi)
]

# Marathi-specific markers within Devanagari script
MARATHI_MARKERS = {"आहे", "नाही", "मध्ये", "माझ्या", "आमच्या", "पाणी", "रस्ता", "कचरा", "लाईट", "साठी", "ळ"}

# Romanized hints for common Indian grievance words
ROMANIZED_HINTS = {
    "te": {"nillu", "neellu", "rodd", "roaddu", "gunthalu", "guntalu", "chetha", "vidhi", "currentu", "karrent", "maa", "ikkada", "ledu", "vachindi", "cheyandi", "colony lo", "ward lo", "samasya"},
    "hi": {"paani", "pani", "sadak", "gaddha", "gaddhe", "kachra", "kuda", "bijli", "naali", "nali", "nahi", "hamare", "yahan", "kripya", "aspatal", "ganda", "samasya"},
    "ta": {"thanni", "tanni", "saalai", "kuli", "kuppai", "minsaaram", "theru", "illai", "engal", "arugil"},
}


class LanguageDetector:
    def __init__(self, confidence_threshold: float = 0.75):
        self.confidence_threshold = confidence_threshold

    def detect(self, text: str) -> Tuple[str, float]:
        """Detect language using Unicode script analysis + optional langdetect. Returns (lang_code, confidence)."""
        if not text or len(text.strip()) < 2:
            return "en", 1.0

        detailed = self.detect_detailed(text)
        if not detailed:
            return "en", 0.5
        lang_code, confidence = detailed[0]
        if confidence < self.confidence_threshold:
            logger.debug("Low confidence language detection: %s (%.2f)", lang_code, confidence)
        return lang_code, round(confidence, 4)

    def detect_detailed(self, text: str) -> List[Tuple[str, float]]:
        """Detect candidate languages with probability scores."""
        if not text or len(text.strip()) < 2:
            return [("en", 1.0)]

        # 1. Count alphabetic/script characters — exact and deterministic for Indic scripts
        total_script_chars = 0
        counts = {}
        for code, pattern in SCRIPT_RANGES:
            matched = len(pattern.findall(text))
            if matched > 0:
                counts[code] = matched
                total_script_chars += matched

        if total_script_chars >= 2:
            latin_chars = len(re.findall(r"[A-Za-z]", text))
            denom = total_script_chars + latin_chars
            results: List[Tuple[str, float]] = []
            for code, cnt in sorted(counts.items(), key=lambda x: x[1], reverse=True):
                prob = min(0.99, max(0.55, cnt / max(denom, 1)))
                if code == "hi" and any(m in text for m in MARATHI_MARKERS):
                    results.append(("mr", round(prob, 4)))
                    results.append(("hi", round(max(0.05, 1.0 - prob), 4)))
                else:
                    results.append((code, round(prob, 4)))
            if latin_chars > 0:
                results.append(("en", round(latin_chars / max(denom, 1), 4)))
            return sorted(results, key=lambda x: x[1], reverse=True)

        # 2. Try langdetect if available for Latin-script languages
        if HAS_LANGDETECT:
            try:
                langs = detect_langs(text)
                if langs:
                    mapped = [(l.lang if l.lang in SUPPORTED_LANGUAGES else "en", round(float(l.prob), 4)) for l in langs]
                    if mapped[0][0] != "en" or mapped[0][1] >= 0.7:
                        return mapped
            except LangDetectException:
                pass

        # 3. Check romanized Telugu/Hindi/Tamil keywords
        lower = text.lower()
        tokens = set(re.findall(r"[a-z]+", lower))
        hint_scores = {}
        for code, hints in ROMANIZED_HINTS.items():
            hits = sum(1 for h in hints if (" " in h and h in lower) or h in tokens)
            if hits >= 2:
                hint_scores[code] = min(0.92, 0.55 + hits * 0.1)
        if hint_scores:
            best = max(hint_scores.items(), key=lambda x: x[1])
            return [(best[0], round(best[1], 4)), ("en", round(1.0 - best[1], 4))]

        return [("en", 0.94)]

    def is_supported(self, lang_code: str) -> bool:
        return lang_code in SUPPORTED_LANGUAGES

    def get_language_name(self, lang_code: str) -> str:
        return SUPPORTED_LANGUAGES.get(lang_code, "Unknown")
