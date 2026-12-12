"""Rubric V2 (presentation-score-v2) as data, plus exact score arithmetic.

AI-assisted with Claude Code, prompted by Seoyeon (November 14, 2026); see docs/ai-collaboration-prompts.md.
The anchors, weights and formulas match docs/presentation-score-v2.md and the
November 13, 2026 rubric reference. To change the rubric, add a new Rubric
value with a new version; stored runs keep the version they were scored with.
"""
from dataclasses import dataclass
from fractions import Fraction

LEVELS = ('beginning', 'emerging', 'competent', 'advanced')


@dataclass(frozen=True)
class Criterion:
    id: str
    label: str
    maximum: int
    anchors: tuple[str, str, str, str]  # In LEVELS order.


@dataclass(frozen=True)
class Rubric:
    version: str
    slide: tuple[Criterion, ...]
    whole: tuple[Criterion, ...]
    slide_weight: Fraction
    whole_weight: Fraction


RUBRIC_V2 = Rubric(
    version='presentation-score-v2',
    slide=(
        Criterion('essential_coverage', 'Essential coverage', 40, (
            'Essential meaning missing or obscured',
            'Partial meaning with consequential gaps',
            'Essential meaning communicated appropriately',
            'Essential meaning communicated with effective prioritization')),
        Criterion('explanation_depth', 'Explanation depth', 35, (
            'Essential meaning remains unexplained',
            'Important relationships remain unclear',
            'Suitable explanations or examples establish meaning',
            'Explanations connect relationships and implications effectively')),
        Criterion('clarity_relevance', 'Clarity and relevance', 25, (
            'Ambiguity or digression obstructs understanding',
            'Recurring friction obscures the message',
            'Clear, relevant expression supports understanding',
            'Precise, economical expression consistently aids understanding')),
    ),
    whole=(
        Criterion('structure', 'Structure', 25, (
            'Purpose or ending leaves the message unresolved',
            'Opening or conclusion provides weak orientation',
            'Purpose, organization and takeaway are clear',
            'Opening and conclusion form an effective framework')),
        Criterion('coherence', 'Coherence', 25, (
            'Disconnected sequencing obstructs understanding',
            'Unexplained jumps interrupt connections',
            'Ideas and transitions form a logical sequence',
            'Relationships and transitions build a coherent whole')),
        Criterion('audience_suitability', 'Audience suitability', 25, (
            'Framing substantially obstructs the supplied audience',
            'Consequential assumptions remain unexplained',
            'Context and terminology suit the supplied audience',
            'Framing consistently anticipates audience needs')),
        Criterion('delivery', 'Delivery', 25, (
            'Supported continuity or timing problems materially obstruct communication',
            'Supported disruptions sometimes impede understanding',
            'Continuity and time allocation support understanding',
            'Intentional continuity and pacing consistently aid processing and emphasis')),
    ),
    slide_weight=Fraction(7, 10),
    whole_weight=Fraction(3, 10),
)
CURRENT = RUBRIC_V2

# Build 102 (John, 2026-12-12): opening and closing slides are graded with their own criteria instead of being
# left out. Same four levels, same 100-point slide scale, so they average with the other slides unchanged.
# Bump EDGE_VERSION when these criteria or the edge-slide prompt change.
EDGE_VERSION = 'edge-slides-v1'
OPENING = (
    Criterion('opening_hook', 'Hook and purpose', 40, (
        'No reason to listen or purpose is given',
        'Purpose is stated but generic or unconnected to the audience',
        'Clear purpose and why it matters to this audience',
        'A compelling hook makes the purpose memorable for this audience')),
    Criterion('opening_orientation', 'Orientation', 35, (
        'Topic or speaker is unclear',
        'Topic is named but the audience cannot tell what is coming',
        'Topic and speaker are clear and the talk ahead is previewed',
        'A concise roadmap prepares the audience for the whole talk')),
    Criterion('opening_clarity', 'Clarity', 25, (
        'Rambling or confusing start obstructs the opening',
        'Hesitant or wordy start blurs the opening',
        'Clear, concise opening',
        'Crisp, confident framing that draws the audience in')),
)
CLOSING = (
    Criterion('closing_synthesis', 'Summary', 40, (
        'No summary of what was presented',
        'Summary is partial or adds new material',
        'Key points are summarized accurately',
        'Key points are tied together into a clear synthesis')),
    Criterion('closing_takeaway', 'Takeaway', 35, (
        'No message for the audience to keep',
        'Takeaway is vague or generic',
        'A clear takeaway or next step for this audience',
        'A memorable takeaway or call to action that follows from the talk')),
    Criterion('closing_end', 'Clear ending', 25, (
        'The talk trails off without a clear end',
        'The ending is abrupt or drawn out',
        'A clear, definite close',
        'A polished close that hands off smoothly to questions')),
)


def slide_criteria(rubric: Rubric, role: str | None = None) -> tuple[Criterion, ...]:
    """Criteria for one slide: the opening or closing set for an edge slide, else the rubric's slide set."""
    return OPENING if role == 'opening' else CLOSING if role == 'closing' else rubric.slide


def criterion_points(criterion: Criterion, level: str) -> Fraction:
    """Maximum x level units / 3: Beginning 0, Emerging 1/3, Competent 2/3, Advanced full."""
    return Fraction(criterion.maximum * LEVELS.index(level), 3)


def component_points(criteria: tuple[Criterion, ...], levels: dict[str, str]) -> Fraction:
    """Exact points for one complete criterion set; every criterion needs a level."""
    if set(levels) != {c.id for c in criteria} or any(v not in LEVELS for v in levels.values()):
        raise ValueError('Every criterion needs exactly one valid level.')
    return sum((criterion_points(c, levels[c.id]) for c in criteria), Fraction(0))


def next_level_gain(criterion: Criterion, level: str) -> Fraction:
    """Points this criterion adds to its component when raised one level."""
    return Fraction(0) if level == LEVELS[-1] else Fraction(criterion.maximum, 3)


def overall_points(rubric: Rubric, slide_points: list[Fraction], whole_points: Fraction) -> Fraction:
    """0.70 x mean of applicable slide scores + 0.30 x whole score, unrounded."""
    if not slide_points:
        raise ValueError('At least one applicable slide is required.')
    mean = sum(slide_points, Fraction(0)) / len(slide_points)
    return rubric.slide_weight * mean + rubric.whole_weight * whole_points


def round_half_up(points: Fraction) -> int:
    """Round once, for publication; never average rounded values."""
    whole, remainder = divmod(points.numerator, points.denominator)
    return whole + int(2 * remainder >= points.denominator)


def overall_level(points: Fraction) -> str:
    """Level band for a 0-100 score; ties go to the higher band."""
    bands = (Fraction(100, 6), Fraction(50), Fraction(250, 3))
    for level, upper in zip(LEVELS, bands):
        if points < upper:
            return level
    return LEVELS[-1]


def rows(criteria) -> list[dict]:
    return [{'id': c.id, 'label': c.label, 'maximum_points': c.maximum,
             'levels': dict(zip(LEVELS, c.anchors))} for c in criteria]


def describe(rubric: Rubric = CURRENT) -> dict:
    """JSON rubric for prompts and API responses."""
    return {'version': rubric.version, 'slide_criteria': rows(rubric.slide), 'whole_criteria': rows(rubric.whole)}
