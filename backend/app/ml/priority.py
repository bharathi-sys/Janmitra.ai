from dataclasses import dataclass, field
from typing import List, Optional


@dataclass
class PriorityResult:
    priority: str  # critical | high | medium | low
    urgency: str   # Immediate | Urgent | Normal | Low
    score: float
    explanation: str
    factors: List[str] = field(default_factory=list)
    requires_human_review: bool = False


class PriorityDetector:
    """Explainable priority scoring engine considering severity, safety risks, duration, affected population, and duplicate volume."""

    CRITICAL_PATTERNS = [
        ("contamination", "Water contamination poses direct public health risk"),
        ("poison", "Suspected toxic contamination safety hazard"),
        ("sewage mixing", "Sewage mixing with potable water"),
        ("bridge collapse", "Structural bridge collapse hazard"),
        ("sinkhole", "Severe sinkhole safety hazard"),
        ("electrocution", "Immediate electrocution danger"),
        ("sparking wire", "Live sparking electrical wire hazard"),
        ("transformer blast", "Transformer failure/blast emergency"),
        ("transformer fire", "Electrical fire emergency"),
        ("fire", "Fire hazard reported"),
        ("medical emergency", "Critical medical emergency"),
        ("epidemic", "Potential epidemic outbreak risk"),
        ("house flooding", "Active residential flooding emergency"),
        ("building collapse", "Structural collapse risk"),
        ("accident", "Active safety risk / accident reported"),
        ("toxic waste", "Hazardous toxic waste exposure"),
        ("death", "Life-safety fatality reported"),
    ]

    HIGH_PATTERNS = [
        ("no water", "Complete water supply outage"),
        ("water shortage", "Sustained water shortage affecting daily life"),
        ("pipe burst", "Major water pipeline rupture"),
        ("major leak", "Major infrastructure leak"),
        ("large pothole", "Large pothole creating collision danger"),
        ("deep pothole", "Deep pothole creating collision danger"),
        ("severely damaged", "Severe road/infrastructure damage"),
        ("highway", "High-traffic arterial road affected"),
        ("main road", "Major arterial road affected"),
        ("garbage not collected", "Uncollected waste buildup risk"),
        ("overflowing", "Overflowing civic infrastructure"),
        ("power outage", "Power outage affecting residents"),
        ("no electricity", "Complete electricity outage"),
        ("voltage fluctuation", "Damaging voltage fluctuations"),
        ("road flooding", "Road flooding impeding mobility"),
        ("waterlogging", "Severe waterlogging disrupting access"),
        ("blocked", "Major blockage in drainage/service"),
        ("no doctor", "Absence of essential medical staff"),
        ("medicine shortage", "Essential medicine shortage"),
        ("ambulance", "Ambulance service disruption"),
        ("women safety", "Public lighting/women's safety concern"),
        ("dark", "Dark street creating public safety risk"),
    ]

    DURATION_PATTERNS = [
        ("week", 0.18, "Issue has persisted for a week or longer"),
        ("months", 0.25, "Chronic unresolved issue spanning months"),
        ("days", 0.14, "Multi-day service disruption"),
        ("three days", 0.16, "Disruption ongoing for 3+ days"),
        ("five days", 0.2, "Disruption ongoing for 5+ days"),
        ("48 hours", 0.12, "Ongoing for 48+ hours"),
        ("72 hours", 0.16, "Ongoing for 72+ hours"),
    ]

    POPULATION_PATTERNS = [
        ("entire colony", 0.18, "Affects an entire colony/neighborhood"),
        ("whole ward", 0.22, "Affects an entire ward"),
        ("hundreds", 0.2, "Hundreds of residents impacted"),
        ("school", 0.15, "Near school — vulnerable population impacted"),
        ("hospital", 0.16, "Near hospital — critical facility impacted"),
        ("elderly", 0.12, "Elderly residents affected"),
        ("children", 0.14, "Children safety impacted"),
        ("colony", 0.08, "Community-level issue affecting multiple households"),
        ("locality", 0.08, "Locality-wide impact"),
    ]

    LOW_PATTERNS = [
        ("suggestion", "General improvement suggestion"),
        ("new route", "New service request"),
        ("meter reading", "Routine billing/meter query"),
        ("upgrade", "Infrastructure upgrade request"),
        ("extra bin", "Additional amenity request"),
        ("minor crack", "Minor cosmetic issue"),
        ("drip", "Minor dripping leak"),
        ("tariff", "Routine tariff inquiry"),
    ]

    def detect(
        self,
        text: str,
        category: str = "General",
        duplicate_count: int = 0,
        category_priority_hint: Optional[str] = None,
    ) -> PriorityResult:
        lower = (text or "").lower()
        score = 0.35  # baseline medium
        factors: List[str] = []

        # Critical indicators
        for kw, reason in self.CRITICAL_PATTERNS:
            if kw in lower:
                score = max(score, 0.88)
                factors.append(reason)

        # High indicators
        for kw, reason in self.HIGH_PATTERNS:
            if kw in lower:
                score = max(score, 0.68)
                score += 0.03
                factors.append(reason)

        # Duration multipliers
        for kw, boost, reason in self.DURATION_PATTERNS:
            if kw in lower:
                score += boost
                factors.append(reason)
                break

        # Affected population / sensitive locations
        for kw, boost, reason in self.POPULATION_PATTERNS:
            if kw in lower:
                score += boost
                factors.append(reason)

        # Duplicate volume escalation
        if duplicate_count >= 5:
            score += 0.25
            factors.append(f"High duplicate cluster volume ({duplicate_count} similar reports)")
        elif duplicate_count >= 3:
            score += 0.15
            factors.append(f"Recurring community issue ({duplicate_count} similar reports)")
        elif duplicate_count >= 1:
            score += 0.07
            factors.append(f"Corroborated by {duplicate_count} similar existing report(s)")

        # Low-severity override only if no critical/high safety flags triggered
        if score < 0.65:
            for kw, reason in self.LOW_PATTERNS:
                if kw in lower:
                    score = min(score, 0.24)
                    factors.append(reason)

        # Incorporate category hint softly
        hint_map = {"critical": 0.9, "high": 0.72, "medium": 0.45, "low": 0.2}
        if category_priority_hint in hint_map and not factors:
            score = hint_map[category_priority_hint]
            factors.append(f"Baseline priority from '{category}' classification rules")

        score = round(max(0.1, min(0.99, score)), 3)

        if score >= 0.85:
            priority, urgency, review = "critical", "Immediate", True
        elif score >= 0.62:
            priority, urgency, review = "high", "Urgent", False
        elif score >= 0.32:
            priority, urgency, review = "medium", "Normal", False
        else:
            priority, urgency, review = "low", "Low", False

        if not factors:
            factors.append(f"Standard severity assessment for '{category}' complaint")

        explanation = "; ".join(dict.fromkeys(factors[:4]))
        if review:
            explanation += " (Flagged for mandatory official review — AI does not finalize critical decisions.)"

        return PriorityResult(
            priority=priority,
            urgency=urgency,
            score=score,
            explanation=explanation,
            factors=list(dict.fromkeys(factors)),
            requires_human_review=review,
        )
