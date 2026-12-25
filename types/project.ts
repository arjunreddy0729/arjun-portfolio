/** A number shown to visitors, optionally linked to where it can be checked. */
export type HeroMetric = {
    value: string;
    suffix: string;
    label: string;
    source?: string;
};

export type ProofPoint = {
    value: string;
    label: string;
};

export type RecordedPassage = {
    title: string;
    section: string;
    /** Rows of the table inside the passage, when it is worth showing. */
    table?: [string, string][];
};

export type RecordedPerson = {
    id: string;
    name: string;
    team: string;
    allowed: boolean;
    verdict: string;
    passages: RecordedPassage[];
    /** Title of the document this person's search never returned. */
    withheld?: string;
    withheld_note?: string;
    /** What the assistant replied, word for word. */
    reply?: string;
};

/** The same question asked by two people, recorded from the live demo. */
export type PermissionRecording = {
    question: string;
    note: string;
    people: RecordedPerson[];
};

export type ProjectScreenshot = {
    src: string;
    width: number;
    height: number;
    alt: string;
    url: string;
};

export type CaseStudyPoint = {
    title: string;
    detail: string;
};

export type CaseStudyStep = CaseStudyPoint & {
    /** Marks the one step that makes the project different. */
    key?: boolean;
};

export type CaseStudyResult = {
    value: string;
    label: string;
    note: string;
};

export type CaseStudyExperiment = {
    title: string;
    detail: string;
    chart_title: string;
    unit: string;
    bars: { label: string; status: string; value: number }[];
    footnote: string;
};

export type CaseStudy = {
    problem: CaseStudyPoint[];
    steps: CaseStudyStep[];
    decisions: CaseStudyPoint[];
    results: CaseStudyResult[];
    results_link?: string;
    experiment?: CaseStudyExperiment;
    limits: string[];
};

export type ProjectItem = {
    id: string;
    slug: string;
    title: string;
    category: string;
    year: string;
    tagline: string;
    description: string;
    repo: string;
    demo?: string;
    stack: string[];
    proof: ProofPoint[];
    recording?: PermissionRecording;
    screenshot?: ProjectScreenshot;
    case_study: CaseStudy;
};

/** How a photo is cropped for one frame: the point to keep in view, and how far to zoom in on it. */
export type PhotoCrop = {
    at: string;
    zoom?: number;
};

export type CourtShot = {
    src: string;
    alt: string;
    /** Taken upright, so it opens taller than the others. */
    upright?: boolean;
    /** Crops for the court lying down, the court standing up (phones), and the opened photo. */
    crop: { wide: PhotoCrop; tall: PhotoCrop; open: PhotoCrop };
};

/** Photos shown on a pickleball court: four in the service boxes, a fifth in the kitchen. */
export type CourtGalleryContent = {
    title: string;
    note: string;
    hint: string;
    hint_touch: string;
    next: string;
    shots: CourtShot[];
};

export type ExperienceItem = {
    id: string;
    role: string;
    /** What the job was in plain words, when the official title doesn't say. */
    focus: string;
    company: string;
    location: string;
    type: string;
    period: string;
    current?: boolean;
    /** Separate titles held at the same place, newest first. */
    roles?: { title: string; period: string }[];
    points: string[];
    tags: string[];
    gallery?: CourtGalleryContent;
};

export type CertificationItem = {
    name: string;
    issuer: string;
    topics: string[];
    /** Public page where the certificate can be verified. */
    url?: string;
};

export type EducationItem = {
    school: string;
    degree: string;
    grade: string;
    location: string;
    period: string;
};

export type SkillSource = {
    id: number;
    label: string;
};

export type SkillGroup = {
    title: string;
    items: { name: string; used_in: number[] }[];
};

export type RoadmapItem = {
    id: string;
    year: string;
    title: string;
    description: string;
};
