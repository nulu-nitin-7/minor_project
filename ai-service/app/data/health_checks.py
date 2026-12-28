"""The words of the health checks: what each one asks and what its result says.

The models themselves are trained in ../model-training and stored in models/checks,
each next to a card with its measured accuracy. The keys here are the names the
models were trained with, so they must not be changed on their own.

Two rules for every text: a result is a pattern score and never a diagnosis, and a
low score is never called an all-clear.
"""
from __future__ import annotations

from dataclasses import dataclass, field


@dataclass(frozen=True)
class Question:
    key: str
    # Short name, used in the list of reasons: "Creatinine: 1.9 mg/dL".
    name: str
    ask: str
    help: str = ""
    # Fixed answers as (value, what the button says, what the list of reasons says).
    options: tuple[tuple[float, str, str], ...] = ()
    # Or a number between two limits.
    unit: str = ""
    low: float | None = None
    high: float | None = None
    step: float = 1
    # Where the website may already know the answer from.
    lab: str | None = None
    profile: str | None = None


@dataclass(frozen=True)
class Check:
    id: str
    title: str
    group: str
    summary: str
    intro: str
    # What the study knew about its people, for "In the study, this person ...".
    had: str
    had_not: str
    sections: tuple[tuple[str, tuple[Question, ...]], ...]
    # What the result says at 50 out of 100 or more, and below.
    above: str
    below: str
    next_above: str
    next_below: str
    # Shown next to the reasons, where an answer counts in a way people do not expect.
    note: str = ""
    # Mental health checks always show where to find someone to talk to.
    support: bool = False
    urgent: dict[str, float] = field(default_factory=dict)

    @property
    def questions(self) -> list[Question]:
        return [question for _, questions in self.sections for question in questions]


def yes_no(key: str, name: str, ask: str, help: str = "", profile: str | None = None) -> Question:
    return Question(key, name, ask, help, options=((0, "No", "no"), (1, "Yes", "yes")), profile=profile)


def number(key: str, name: str, ask: str, unit: str, low: float, high: float, step: float = 1, help: str = "",
           lab: str | None = None, profile: str | None = None) -> Question:
    return Question(key, name, ask, help, unit=unit, low=low, high=high, step=step, lab=lab, profile=profile)


def scale(options: tuple[str, ...]):
    """Questions that all share the same answers, scored 0, 1, 2 and so on."""
    answers = tuple((float(i), text, text.lower()) for i, text in enumerate(options))
    return lambda key, name, ask: Question(key, name, ask, options=answers)


AGE = number("age", "Age", "How old are you?", "years", 1, 110, profile="age")
SEX = Question("male", "Sex", "What is your sex?", "As recorded at birth.", options=((0, "Female", "female"), (1, "Male", "male")), profile="male")

HEART = Check(
    id="heart",
    title="Heart disease",
    group="body",
    summary="Symptoms, health history, ECG and blood tests: do they fit narrowed heart arteries?",
    had="had narrowed heart arteries",
    had_not="had no narrowed heart arteries",
    intro="Skip anything you do not know. The ECG and blood test answers are on the reports from your doctor.",
    sections=(
        ("About you", (
            AGE,
            SEX,
            Question("chest_pain", "Chest pain", "Do you get chest pain?",
                     "Typical heart pain is a pressure behind the breastbone, comes with effort or stress, and goes away with rest.",
                     options=((0, "No chest pain", "none"), (1, "Yes, but at most one of these fits", "not heart-like"),
                              (2, "Yes, and two of these fit", "partly typical"), (3, "Yes, and all three fit", "typical"))),
        )),
        ("Your health", (
            yes_no("high_blood_pressure", "High blood pressure", "Do you have high blood pressure?", profile="high blood pressure"),
            yes_no("diabetes", "Diabetes", "Do you have diabetes?", profile="diabetes"),
            yes_no("smoker", "Smokes", "Do you smoke?"),
            yes_no("family_history", "Heart disease in family", "Does heart disease run in your family?"),
            number("systolic", "Blood pressure (upper)", "Blood pressure, upper number", "mmHg", 70, 250, help="The first number, such as 130 in 130/80."),
            number("pulse", "Pulse", "Pulse at rest", "beats a minute", 35, 200),
        )),
        ("Heart tracing (ECG)", (
            yes_no("q_wave", "ECG: Q wave", "Does the ECG report mention Q waves?"),
            yes_no("st_elevation", "ECG: ST raised", "Does it mention ST elevation?"),
            yes_no("t_inversion", "ECG: T wave inverted", "Does it mention T wave inversion?"),
        )),
        ("Blood tests", (
            number("glucose", "Fasting glucose", "Fasting glucose", "mg/dL", 40, 600, lab="GLUCOSE_FASTING"),
            number("triglycerides", "Triglycerides", "Triglycerides", "mg/dL", 20, 1500, lab="TRIGLYCERIDES"),
            number("esr", "ESR", "ESR", "mm/hour", 0, 150, help="A general sign of inflammation. Also called sed rate."),
            number("wbc", "White blood cells", "White blood cells", "thousand per µL", 1, 40, 0.1, help="7,200 per µL is 7.2.", lab="WBC"),
        )),
    ),
    above="These answers look more like those of people with narrowed heart arteries.",
    below="These answers look more like those of people without narrowed heart arteries.",
    next_above="Show this to a doctor soon. A stress test or a heart scan can tell what is really going on. "
    "Chest pain right now, or pain that spreads to the arm or jaw, is an emergency: call for help at once.",
    next_below="This does not rule out heart disease. If you get chest pain, see a doctor whatever this score says.",
)

DIABETES = Check(
    id="diabetes",
    title="Diabetes",
    group="body",
    summary="Everyday symptoms, answered with yes or no. No blood test needed.",
    had="had diabetes",
    had_not="did not have diabetes",
    intro="Answer for the past few months. Skip anything you are not sure about.",
    sections=(
        ("About you", (
            AGE,
            yes_no("obesity", "Obesity", "Are you very overweight?", "A BMI of 30 or more."),
        )),
        ("The best known signs", (
            yes_no("urinates_often", "Urinates often", "Do you pass urine much more often than you used to?"),
            yes_no("very_thirsty", "Very thirsty", "Are you unusually thirsty?"),
            yes_no("very_hungry", "Very hungry", "Are you unusually hungry?"),
            yes_no("sudden_weight_loss", "Sudden weight loss", "Have you lost weight without trying?"),
            yes_no("blurred_vision", "Blurred vision", "Is your sight blurred at times?"),
        )),
        ("Other changes", (
            yes_no("weakness", "Weakness", "Do you feel weak or tired all the time?"),
            yes_no("partial_weakness", "Weakness on one side or limb", "Is an arm, a leg or one side of your body weaker than usual?"),
            yes_no("thrush", "Genital thrush", "Have you had genital thrush?", "An itchy yeast infection."),
            yes_no("irritability", "Irritability", "Are you more irritable than usual?"),
            yes_no("muscle_stiffness", "Muscle stiffness", "Are your muscles stiff?"),
            yes_no("hair_loss", "Hair loss", "Are you losing hair?"),
        )),
    ),
    above="These answers look more like those of people with diabetes.",
    below="These answers look more like those of people without diabetes.",
    next_above="Ask a doctor for a blood sugar test, such as fasting glucose or HbA1c. It is quick and gives a real answer.",
    next_below="This does not rule out diabetes, because early diabetes often causes no symptoms. Only a blood sugar test can tell.",
    note="Hair loss and stiff muscles lower this score. In the study they were seen more often in people without diabetes.",
)

KIDNEY = Check(
    id="kidney",
    title="Kidney disease",
    group="body",
    summary="A few numbers from a blood and urine report, and four yes or no answers.",
    had="had chronic kidney disease",
    had_not="did not have kidney disease",
    intro="You need a recent blood and urine report. Skip anything that is not on it.",
    sections=(
        ("Blood tests", (
            number("sc", "Creatinine", "Creatinine", "mg/dL", 0.1, 80, 0.1, lab="CREATININE"),
            number("hemo", "Haemoglobin", "Haemoglobin", "g/dL", 3, 20, 0.1, lab="HEMOGLOBIN"),
            number("bgr", "Blood glucose", "Blood glucose, at any time of day", "mg/dL", 20, 600),
        )),
        ("Urine test", (
            Question("al", "Protein in urine", "Protein (albumin) in urine", "Written as nil, 1+, 2+ and so on.",
                     options=((0, "None", "none"), (1, "1+", "1+"), (2, "2+", "2+"), (3, "3+", "3+"), (4, "4+", "4+"), (5, "5+", "5+"))),
            Question("sg", "Urine concentration", "Specific gravity of urine", "Shows how concentrated the urine is.",
                     options=tuple((value, f"{value:.3f}", f"{value:.3f}") for value in (1.005, 1.010, 1.015, 1.020, 1.025))),
        )),
        ("Your health", (
            number("bp", "Blood pressure (lower)", "Blood pressure, lower number", "mmHg", 40, 180, help="The second number, such as 80 in 130/80."),
            yes_no("htn", "High blood pressure", "Do you have high blood pressure?", profile="high blood pressure"),
            yes_no("dm", "Diabetes", "Do you have diabetes?", profile="diabetes"),
            yes_no("appet", "Poor appetite", "Is your appetite poor?"),
            yes_no("pe", "Swollen feet", "Are your feet or ankles swollen?"),
        )),
    ),
    above="These answers look more like those of people with chronic kidney disease.",
    below="These answers look more like those of people without chronic kidney disease.",
    next_above="Show your report to a doctor. Kidney disease is confirmed by repeating blood and urine tests over three months.",
    next_below="This does not rule out kidney disease. Keep the check-ups your doctor advised, above all with diabetes or high blood pressure.",
)

PARKINSONS = Check(
    id="parkinsons",
    title="Parkinson's disease",
    group="mind",
    summary="Measurements of a long “aaah”. Parkinson's disease can make a voice weaker and less steady.",
    had="had Parkinson's disease",
    had_not="did not have Parkinson's disease",
    intro="These numbers come from voice analysis software, which few people have at home. The easiest way to see how this check works is a sample person.",
    sections=(
        ("The person", (SEX,)),
        ("How steady the voice is", (
            number("jitter", "Pitch tremble (jitter)", "Jitter: how much the pitch trembles", "%", 0, 20, 0.0001),
            number("shimmer", "Loudness tremble (shimmer)", "Shimmer: how much the loudness trembles", "", 0, 1, 0.0001),
            number("ppe", "Unsteady pitch (PPE)", "PPE: how unsteady the pitch is", "", 0, 2, 0.0001),
            number("rpde", "Irregular vibration (RPDE)", "RPDE: how irregular the vibration is", "", 0, 1, 0.0001),
        )),
        ("How clear the sound is", (
            number("hnr", "Clear tone (HNR)", "HNR: clear tone compared with breathy noise", "dB", 0, 150, 0.0001),
            number("gne", "Clean voice source (GNE)", "GNE: how clean the voice source is", "", 0, 2, 0.0001),
            number("dfa", "Breath noise pattern (DFA)", "DFA: the pattern of the breath noise", "", 0, 2, 0.0001),
            number("mfcc", "Sound shape (MFCC)", "MFCC: the shape of the sound, average", "", 0, 5, 0.0001),
            number("delta", "Change of sound shape (Delta)", "Delta: how that shape changes, average", "", 0, 5, 0.0001),
        )),
    ),
    above="These voice measurements look more like those of people with Parkinson's disease.",
    below="These voice measurements look more like those of people without Parkinson's disease.",
    next_above="A voice alone cannot show Parkinson's disease: a cold, smoking and age change it too. "
    "Someone who also notices shaking, stiffness or slow movement should see a doctor.",
    next_below="This does not rule out Parkinson's disease. Shaking, stiffness or slow movement are a reason to see a doctor whatever this score says.",
    note="These measurements only make sense together. A single one should not be read as good or bad.",
)

_WEEK = scale(("Not at all", "Some of the time", "A good part of the time", "Most of the time"))
_WEEK_INTRO = "How much did each sentence apply to you over the past week? There are no right or wrong answers. Nobody else can see them."

DEPRESSION = Check(
    id="depression",
    title="Depression",
    group="mind",
    had="had moderate or stronger signs of depression",
    had_not="had few or mild signs of depression",
    summary="Seven sentences about the past week, from the widely used DASS questionnaire.",
    intro=_WEEK_INTRO,
    sections=(("The past week", (
        _WEEK("no_positive_feeling", "No positive feelings", "I couldn't seem to experience any positive feeling at all."),
        _WEEK("no_initiative", "Hard to get started", "I found it difficult to work up the initiative to do things."),
        _WEEK("nothing_to_look_forward_to", "Nothing to look forward to", "I felt that I had nothing to look forward to."),
        _WEEK("down_hearted", "Down-hearted and blue", "I felt down-hearted and blue."),
        _WEEK("no_enthusiasm", "No enthusiasm", "I was unable to become enthusiastic about anything."),
        _WEEK("not_worth_much", "Not worth much as a person", "I felt I wasn't worth much as a person."),
        _WEEK("life_meaningless", "Life feels meaningless", "I felt that life was meaningless."),
    )),),
    above="These answers fit moderate or stronger signs of depression.",
    below="These answers fit few or mild signs of depression.",
    next_above="This is not a diagnosis, and depression can be treated. Talk to a doctor, a counsellor or someone you trust.",
    next_below="If you feel low anyway, talk to someone. A low score is no reason to wait.",
    support=True,
    urgent={"life_meaningless": 2},
)

ANXIETY = Check(
    id="anxiety",
    title="Anxiety",
    group="mind",
    had="had moderate or stronger signs of anxiety",
    had_not="had few or mild signs of anxiety",
    summary="Seven sentences about the past week, from the widely used DASS questionnaire.",
    intro=_WEEK_INTRO,
    sections=(("The past week", (
        _WEEK("dry_mouth", "Dry mouth", "I was aware of dryness of my mouth."),
        _WEEK("breathing_difficulty", "Trouble breathing", "I experienced breathing difficulty, such as breathing very fast or being breathless without physical effort."),
        _WEEK("trembling", "Trembling", "I experienced trembling, for example in the hands."),
        _WEEK("fear_of_panicking", "Worried about panicking", "I was worried about situations in which I might panic and make a fool of myself."),
        _WEEK("close_to_panic", "Close to panic", "I felt I was close to panic."),
        _WEEK("noticed_heartbeat", "Noticed own heartbeat", "I was aware of the action of my heart without physical effort, such as a faster heart rate or a missed beat."),
        _WEEK("scared_without_reason", "Scared without reason", "I felt scared without any good reason."),
    )),),
    above="These answers fit moderate or stronger signs of anxiety.",
    below="These answers fit few or mild signs of anxiety.",
    next_above="This is not a diagnosis, and anxiety can be treated. Talk to a doctor. A racing heart or trouble breathing can also have a physical cause.",
    next_below="If worry gets in the way of your day, talk to someone anyway. A low score is no reason to wait.",
    support=True,
)

# The questions of the OCI-R questionnaire, in our own words.
_MONTH = scale(("Not at all", "A little", "Moderately", "A lot", "Extremely"))

OCD = Check(
    id="ocd",
    title="Obsessive-compulsive disorder (OCD)",
    group="mind",
    summary="18 short sentences about habits and unwanted thoughts.",
    had="had been diagnosed with OCD",
    had_not="did not have OCD",
    intro="How much did each of these bother you over the past month? There are no right or wrong answers. Nobody else can see them.",
    sections=(
        ("Unwanted thoughts", (
            _MONTH("cannot_control_thoughts", "Cannot control own thoughts", "My own thoughts feel out of my control."),
            _MONTH("unpleasant_thoughts", "Unpleasant thoughts against own will", "Unpleasant thoughts come into my mind when I do not want them."),
            _MONTH("nasty_thoughts", "Hard to get rid of nasty thoughts", "Nasty thoughts come up often, and I struggle to get rid of them."),
        )),
        ("Washing", (
            _MONTH("dislikes_touched_objects", "Hard to touch what others touched", "Touching things that other people have handled is hard for me."),
            _MONTH("washes_when_contaminated", "Washes because of feeling contaminated", "I wash only because I feel dirty or contaminated."),
            _MONTH("washes_hands_often", "Washes hands more than needed", "I wash my hands longer or more often than I need to."),
        )),
        ("Checking", (
            _MONTH("checks_things", "Checks things too often", "I check things more often than I need to."),
            _MONTH("checks_doors", "Checks doors and windows again", "I go back to check doors, windows or drawers."),
            _MONTH("checks_taps_and_switches", "Checks taps and switches again", "After turning off a tap, the gas or a light, I go back to check it."),
        )),
        ("Counting and numbers", (
            _MONTH("needs_to_count", "Must count while doing things", "While doing something, I feel I have to count."),
            _MONTH("repeats_numbers", "Must repeat certain numbers", "I feel I must say certain numbers again and again."),
            _MONTH("good_and_bad_numbers", "Believes in good and bad numbers", "To me, some numbers are good and others are bad."),
        )),
        ("Order", (
            _MONTH("upset_by_disorder", "Upset when things are not in order", "It bothers me when things are out of order."),
            _MONTH("upset_by_rearranging", "Upset when others rearrange things", "I get upset when someone moves my things around."),
            _MONTH("needs_order", "Needs things in a certain order", "My things have to be in one particular order."),
        )),
        ("Collecting", (
            _MONTH("collects_things", "Collected things get in the way", "The things I collect get in my way."),
            _MONTH("collects_unneeded", "Collects things without need", "I collect things I have no use for."),
            _MONTH("cannot_throw_away", "Cannot throw things away", "I keep things because I might need them one day."),
        )),
    ),
    above="These answers look more like those of people who have been diagnosed with OCD.",
    below="These answers look more like those of people without OCD.",
    next_above="This is not a diagnosis, and OCD can be treated. A mental health professional can find out what is behind these habits or thoughts.",
    next_below="If thoughts or habits take up a lot of your day, talk to a professional whatever this score says.",
    note="Answers about collecting and order lower this score. In the study people with OCD did not collect more than others, and hoarding is seen as a condition of its own.",
    support=True,
)

CHECKS: dict[str, Check] = {check.id: check for check in (HEART, DIABETES, KIDNEY, DEPRESSION, ANXIETY, OCD, PARKINSONS)}

GROUPS = {"body": "Body", "mind": "Mind and nerves"}
