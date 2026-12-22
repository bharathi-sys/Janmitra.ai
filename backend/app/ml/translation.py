import asyncio
import logging
import re
from typing import Optional, Tuple

import httpx

from app.core.config import settings

logger = logging.getLogger(__name__)

try:
    from googletrans import Translator as GoogleTranslator  # type: ignore
    HAS_GOOGLETRANS = True
except ImportError:
    GoogleTranslator = None
    HAS_GOOGLETRANS = False

LANGUAGE_CODES = {
    "en": "en", "te": "te", "hi": "hi", "ta": "ta", "kn": "kn",
    "ml": "ml", "bn": "bn", "mr": "mr", "gu": "gu", "pa": "pa",
}

# Rich offline civic grievance glossary for fallback translation (clearly flagged fallback_mode=True)
LOCAL_CIVIC_GLOSSARY = {
    "te": [
        # Roads
        ("దెబ్బతిన్న రోడ్డు", "damaged road"), ("దెబ్బతిన్న రహదారి", "damaged road"),
        ("రోడ్డు చాలా దెబ్బతిన్నది", "road is severely damaged"),
        ("రోడ్డు దెబ్బతిన్నది", "road is damaged"),
        ("రహదారి దెబ్బతిన్నది", "road is damaged"),
        ("పెద్ద గుంతలు", "large potholes"), ("లోతైన గుంతలు", "deep potholes"),
        ("గుంతలు ఉన్నాయి", "there are potholes"), ("గుంతలు", "potholes"),
        ("గుంత", "pothole"), ("రోడ్డుపై", "on the road"), ("రోడ్డు", "road"),
        ("రహదారిపై", "on the road"), ("రహదారి", "road"),
        ("ప్రమాదాలు జరుగుతున్నాయి", "accidents are happening"),
        ("ప్రమాదం", "accident"), ("ప్రమాదాలు", "accidents"),
        ("వంతెన", "bridge"), ("వీధి", "street"), ("మెయిన్ రోడ్డు", "main road"),
        ("మరమ్మత్తు", "repair"), ("వేయండి", "please repair"),
        # Water
        ("నీటి సరఫరా లేదు", "no water supply"), ("నీరు రావడం లేదు", "no water coming"),
        ("మంచి నీరు", "drinking water"), ("త్రాగునీరు", "drinking water"),
        ("నీటి సరఫరా", "water supply"), ("నీటి కొరత", "water shortage"),
        ("నీటి లీకేజీ", "water leakage"), ("పైపు పగిలింది", "pipe burst"),
        ("పైప్‌లైన్", "pipeline"), ("పైపు", "pipe"), ("నీరు", "water"), ("నీళ్లు", "water"),
        ("కలుషిత", "contaminated"), ("మూడు రోజులుగా", "for three days"),
        ("రోజులుగా", "for days"), ("రోజుల నుండి", "for days"),
        # Sanitation
        ("చెత్త సేకరణ", "garbage collection"), ("చెత్త కుప్ప", "garbage pile"),
        ("చెత్తను తీయడం లేదు", "garbage not collected"), ("చెత్త", "garbage"),
        ("మురికి", "dirty waste"), ("దుర్వాసన", "foul smell"),
        ("పారిశుధ్యం", "sanitation"), ("చెత్త బుట్ట", "garbage bin"),
        # Streetlights / Electricity
        ("వీధి దీపాలు పని చేయడం లేదు", "streetlights are not working"),
        ("వీధి దీపాలు", "streetlights"), ("వీధి దీపం", "streetlight"),
        ("దీపాలు", "lights"), ("చీకటిగా ఉంది", "it is dark"), ("చీకటి", "dark"),
        ("విద్యుత్ కోత", "power outage"), ("కరెంటు లేదు", "no electricity"),
        ("కరెంటు", "electricity"), ("విద్యుత్", "electricity"),
        ("ట్రాన్స్‌ఫార్మర్", "transformer"), ("వైరు", "wire"), ("షార్ట్ సర్క్యూట్", "short circuit"),
        # Drainage
        ("డ్రైనేజీ పొంగిపొర్లుతోంది", "drainage is overflowing"),
        ("డ్రైనేజీ మూసుకుపోయింది", "drainage is blocked"),
        ("డ్రైనేజీ", "drainage"), ("మురుగు నీరు", "sewage water"),
        ("మురుగునీరు", "sewage water"), ("వరద", "flooding"), ("నీరు నిలిచింది", "waterlogging"),
        # Healthcare
        ("ప్రభుత్వ ఆసుపత్రి", "government hospital"), ("ఆసుపత్రి", "hospital"),
        ("డాక్టర్ లేరు", "no doctor available"), ("వైద్యుడు", "doctor"),
        ("మందులు లేవు", "medicine shortage"), ("మందులు", "medicines"),
        ("అంబులెన్స్", "ambulance"), ("అత్యవసర", "emergency"),
        # Transport
        ("బస్సు రావడం లేదు", "bus is not coming"), ("బస్సు స్టాప్", "bus stop"), ("బస్సు", "bus"),
        # General / Location
        ("మా కాలనీలో", "in our colony"), ("కాలనీలో", "in colony"), ("కాలనీ", "colony"),
        ("మా ప్రాంతంలో", "in our area"), ("మా వార్డులో", "in our ward"),
        ("వార్డు", "ward"), ("ప్రాంతంలో", "in area"), ("ప్రాంతం", "area"),
        ("చాలా", "very"), ("సమస్య", "problem"), ("అవసరం", "needed"),
        ("దయచేసి", "please"), ("వెంటనే", "immediately"), ("చర్య తీసుకోండి", "take action"),
        ("లేదు", "not available"), ("లేవు", "not available"), ("ఉంది", "is present"),
        ("ఉన్నాయి", "are present"), ("మూడు", "three"), ("రెండు", "two"), ("వారం", "week"),
        ("నిర్మించండి", "build"), ("సరిచేయండి", "fix"), ("శుభ్రం", "clean"),
    ],
    "hi": [
        ("पानी की सप्लाई नहीं है", "no water supply"), ("पानी नहीं आ रहा", "no water coming"),
        ("पीने का पानी", "drinking water"), ("पानी की कमी", "water shortage"),
        ("पाइप फट गया", "pipe burst"), ("पानी", "water"),
        ("सड़क खराब है", "road is damaged"), ("सड़क टूट गई", "road is broken"),
        ("बड़े गड्ढे", "large potholes"), ("गड्ढे हैं", "there are potholes"),
        ("गड्ढे", "potholes"), ("सड़क", "road"), ("दुर्घटना", "accident"),
        ("कचरा नहीं उठाया", "garbage not collected"), ("कचरा", "garbage"),
        ("कूड़ा", "waste"), ("गंदगी", "filth"), ("सफाई", "cleanliness"),
        ("स्ट्रीट लाइट खराब", "streetlight not working"), ("स्ट्रीट लाइट", "streetlight"),
        ("अंधेरा", "dark"), ("बिजली नहीं है", "no electricity"),
        ("बिजली कटौती", "power outage"), ("बिजली", "electricity"), ("ट्रांसफार्मर", "transformer"),
        ("नाली जाम", "drain blocked"), ("नाली", "drain"), ("जलभराव", "waterlogging"),
        ("सीवर", "sewage"), ("बाढ़", "flood"),
        ("अस्पताल", "hospital"), ("डॉक्टर नहीं", "no doctor"), ("दवाई", "medicine"),
        ("एम्बुलेंस", "ambulance"), ("आपातकाल", "emergency"),
        ("बस नहीं आती", "bus not coming"), ("बस स्टॉप", "bus stop"), ("बस", "bus"),
        ("हमारे क्षेत्र में", "in our area"), ("हमारी कॉलोनी में", "in our colony"),
        ("वार्ड", "ward"), ("तीन दिनों से", "for three days"), ("दिनों से", "for days"),
        ("कृपया", "please"), ("तुरंत", "immediately"), ("बहुत", "very"), ("समस्या", "problem"),
    ],
    "ta": [
        ("தண்ணீர் வரவில்லை", "no water supply"), ("குடிநீர்", "drinking water"),
        ("தண்ணீர்", "water"), ("குழாய் உடைப்பு", "pipe burst"),
        ("சாலை சேதமடைந்துள்ளது", "road is damaged"), ("குழிகள்", "potholes"),
        ("சாலை", "road"), ("விபத்து", "accident"),
        ("குப்பை அகற்றப்படவில்லை", "garbage not collected"), ("குப்பை", "garbage"),
        ("தெருவிளக்கு", "streetlight"), ("இருட்டாக", "dark"),
        ("மின்சாரம் இல்லை", "no electricity"), ("மின்சாரம்", "electricity"),
        ("வடிகால்", "drainage"), ("கழிவுநீர்", "sewage"), ("வெள்ளம்", "flooding"),
        ("மருத்துவமனை", "hospital"), ("மருத்துவர்", "doctor"), ("மருந்து", "medicine"),
        ("பேருந்து", "bus"), ("வார்டு", "ward"), ("எங்கள் பகுதியில்", "in our area"),
        ("மூன்று நாட்களாக", "for three days"), ("உடனடியாக", "immediately"),
    ],
    "kn": [
        ("ನೀರು ಬರುತ್ತಿಲ್ಲ", "no water supply"), ("ಕುಡಿಯುವ ನೀರು", "drinking water"),
        ("ನೀರು", "water"), ("ರಸ್ತೆ ಹಾಳಾಗಿದೆ", "road is damaged"),
        ("ಗುಂಡಿಗಳು", "potholes"), ("ರಸ್ತೆ", "road"),
        ("ಕಸ", "garbage"), ("ಬೀದಿ ದೀಪ", "streetlight"), ("ವಿದ್ಯುತ್", "electricity"),
        ("ಒಳಚರಂಡಿ", "drainage"), ("ಆಸ್ಪತ್ರೆ", "hospital"), ("ಬಸ್", "bus"),
        ("ವಾರ್ಡ್", "ward"), ("ನಮ್ಮ ಪ್ರದೇಶದಲ್ಲಿ", "in our area"),
    ],
    "ml": [
        ("വെള്ളം വരുന്നില്ല", "no water supply"), ("കുടിവെള്ളം", "drinking water"),
        ("വെള്ളം", "water"), ("റോഡ് തകർന്നു", "road is damaged"),
        ("കുഴികൾ", "potholes"), ("റോഡ്", "road"),
        ("മാലിന്യം", "garbage"), ("തെരുവുവിളക്ക്", "streetlight"),
        ("വൈദ്യുതി", "electricity"), ("ആശുപത്രി", "hospital"), ("ബസ്", "bus"),
    ],
}


class TranslationService:
    def __init__(self):
        self._cache = {}
        self._google_translator = GoogleTranslator() if HAS_GOOGLETRANS else None

    async def translate_with_meta(
        self,
        text: str,
        target_language: str = "en",
        source_language: Optional[str] = None,
    ) -> Tuple[str, str, bool]:
        """Translate text and return (translated_text, provider_name, fallback_mode)."""
        if not text or not text.strip():
            return text, "passthrough", False

        src = (source_language or "").lower() or None
        dest = LANGUAGE_CODES.get(target_language.lower(), "en")

        if src == dest:
            return text, "passthrough", False

        # If text is already ASCII/English and target is English
        if dest == "en" and not re.search(r"[^\x00-\x7F]", text):
            return text, "passthrough", False

        cache_key = f"{text[:160]}:{src}:{dest}"
        if cache_key in self._cache:
            return self._cache[cache_key]

        # 1. LibreTranslate if configured
        if settings.LIBRETRANSLATE_URL and settings.TRANSLATION_SERVICE in ("auto", "libretranslate"):
            try:
                async with httpx.AsyncClient(timeout=8.0) as client:
                    resp = await client.post(
                        f"{settings.LIBRETRANSLATE_URL.rstrip('/')}/translate",
                        json={"q": text, "source": src or "auto", "target": dest, "format": "text"},
                    )
                    if resp.status_code == 200:
                        translated = resp.json().get("translatedText")
                        if translated:
                            result = (translated, "libretranslate", False)
                            self._cache[cache_key] = result
                            return result
            except Exception as e:
                logger.warning("LibreTranslate failed, falling back: %s", e)

        # 2. Googletrans if installed and enabled
        if self._google_translator is not None and settings.TRANSLATION_SERVICE in ("auto", "googletrans"):
            try:
                loop = asyncio.get_event_loop()
                res = await asyncio.wait_for(
                    loop.run_in_executor(
                        None,
                        lambda: self._google_translator.translate(text, src=src or "auto", dest=dest),
                    ),
                    timeout=8.0,
                )
                if res and getattr(res, "text", None):
                    result = (res.text, "googletrans", False)
                    self._cache[cache_key] = result
                    return result
            except Exception as e:
                logger.warning("googletrans failed, falling back to local glossary: %s", e)

        # 3. Local civic glossary fallback (ensures Indic complaints still classify accurately offline)
        if dest == "en":
            translated, hits = self._local_translate_to_en(text, src)
            if hits > 0:
                result = (translated, "local-civic-glossary", True)
                self._cache[cache_key] = result
                return result

        return text, "local-passthrough", True

    def _local_translate_to_en(self, text: str, source_language: Optional[str]) -> Tuple[str, int]:
        out = text
        hits = 0
        langs = [source_language] if source_language in LOCAL_CIVIC_GLOSSARY else list(LOCAL_CIVIC_GLOSSARY.keys())
        for lang in langs:
            glossary = sorted(LOCAL_CIVIC_GLOSSARY.get(lang, []), key=lambda x: len(x[0]), reverse=True)
            for phrase, eng in glossary:
                if phrase in out:
                    out = out.replace(phrase, f" {eng} ")
                    hits += 1
        # Keep translated English tokens clean; strip leftover untranslated Indic punctuation clutter
        eng_tokens = re.findall(r"[A-Za-z0-9.,!?\-']+", out)
        cleaned = re.sub(r"\s+", " ", " ".join(eng_tokens)).strip()
        if cleaned and hits > 0:
            # Remove duplicate adjacent words while preserving order
            words = cleaned.split()
            dedup = []
            for w in words:
                if not dedup or dedup[-1].lower() != w.lower():
                    dedup.append(w)
            sentence = " ".join(dedup)
            return sentence[0].upper() + sentence[1:], hits
        return text, 0

    async def translate(
        self,
        text: str,
        target_language: str = "en",
        source_language: Optional[str] = None,
    ) -> str:
        translated, _, _ = await self.translate_with_meta(text, target_language, source_language)
        return translated

    async def translate_to_english(self, text: str, source_language: Optional[str] = None) -> str:
        return await self.translate(text, "en", source_language)

    async def translate_from_english(self, text: str, target_language: str) -> str:
        if target_language == "en":
            return text
        return await self.translate(text, target_language, "en")

    def clear_cache(self):
        self._cache.clear()
