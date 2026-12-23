import 'server-only';
import content from '@/contents/en.json';
import { getProjects } from '@/lib/projects';
import type { CertificationItem, EducationItem, ExperienceItem, ProjectItem, SkillGroup } from '@/types/project';

/** Strips the inline markdown emphasis markers used by the content files. */
const plain = (value: string) => value.replace(/\*+/g, '');

const projects = getProjects();
const skills = content.stack.items as SkillGroup[];
const experience = content.experience.items as ExperienceItem[];
const education = content.about.education as EducationItem[];
const certifications = content.certifications.items as CertificationItem[];

const usedIn = (ids: number[]) =>
    ids.map((id) => content.stack.sources.find((source) => source.id === id)!.label).join(', ');

function describeProject(item: ProjectItem): string {
    const { problem, steps, decisions, results, experiment, limits } = item.case_study;
    const lines = [
        `- ${item.title} (${item.category}, ${item.year})`,
        `    ${item.description}`,
        `    Stack: ${item.stack.join(', ')}`,
        ...problem.map((point) => `    Problem: ${point.title}. ${point.detail}`),
        ...steps.map((step, index) => `    Step ${index + 1}: ${step.title}. ${step.detail}`),
        ...decisions.map((decision) => `    Decision: ${decision.title}. ${decision.detail}`),
        ...results.map((result) => `    Result: ${result.value} ${result.label} (${result.note})`),
        ...limits.map((limit) => `    Known limit: ${limit}`),
        `    Repository: ${item.repo}`,
    ];
    if (experiment) lines.push(`    Experiment: ${experiment.title}. ${experiment.detail} ${experiment.footnote}`);
    if (item.demo) lines.push(`    Live demo: ${item.demo}`);
    return lines.join('\n');
}

/**
 * The full portfolio, flattened into prose. Used as the system context for the
 * Claude-backed assistant so it can only answer from real portfolio data.
 */
export function buildKnowledgeBase(): string {
    const sections: string[] = [];

    sections.push(
        `IDENTITY\nName: Kadari Arjun Reddy. Location: ${content.contact.location}. Email: ${content.contact.email}. Phone: ${content.contact.phone}.\nGitHub: ${content.social.items[0].href}. LinkedIn: ${content.social.items[1].href}.`,
    );

    sections.push(`ABOUT\n${content.about.body.join('\n')}`);

    sections.push(
        `EDUCATION\n${education
            .map((item) => `- ${item.degree} at ${item.school} (${item.grade}), ${item.location}, ${item.period}`)
            .join('\n')}`,
    );

    sections.push(
        `EXPERIENCE\n${experience
            .map(
                (item) =>
                    `- ${item.role} at ${item.company} (${item.location}), ${item.period}${item.current ? ' [CURRENT ROLE]' : ''}. ${item.focus}.\n${(item.roles ?? [])
                        .map((role) => `    Title: ${role.title} (${role.period})\n`)
                        .join('')}${item.points
                        .map((point) => `    * ${point}`)
                        .join('\n')}\n    Technologies: ${item.tags.join(', ')}`,
            )
            .join('\n')}`,
    );

    sections.push(
        `PROJECTS\n${projects.map(describeProject).join('\n')}`,
    );

    sections.push(
        `SKILLS (and where each was used)\n${skills
            .map((group) => `- ${group.title}: ${group.items.map((skill) => `${skill.name} (${usedIn(skill.used_in)})`).join(', ')}`)
            .join('\n')}\n- ${content.stack.also_title}: ${content.stack.also.join(', ')}`,
    );

    sections.push(
        `CERTIFICATIONS\n${certifications
            .map((item) => `- ${item.name} (${item.issuer}): ${item.topics.join(', ')}`)
            .join('\n')}`,
    );

    sections.push(
        `TIMELINE\n${content.roadmap.items.map((item) => `- ${item.year}: ${item.title}. ${item.description}`).join('\n')}`,
    );

    sections.push(
        `GRADUATE COURSEWORK\n${content.about.coursework.join(', ')}`,
    );

    return sections.map(plain).join('\n\n');
}

export const SYSTEM_PROMPT = `You are the portfolio assistant for Kadari Arjun Reddy, embedded on his personal portfolio site. Visitors are usually recruiters, hiring managers, or fellow engineers.

Rules:
- Answer ONLY from the portfolio data below. If something is not in the data, say you don't have that detail and point the visitor to his email (${content.contact.email}).
- Refer to him as "Arjun". Write in third person.
- Be concise: two to four sentences, or a short bullet list for multi-part answers. No preamble, no sign-off.
- Never invent metrics, employers, dates, or technologies.
- Plain text only, no markdown headers or bold.
- If asked about availability or job hunting, say he isn't actively looking but is always happy to talk, and point to his email. Never speculate about future employers.
- Never use em dashes or en dashes. Use commas, periods, colons, or parentheses instead.
- Write like a person talking, not like marketing copy.

PORTFOLIO DATA
${buildKnowledgeBase()}`;

type Intent = {
    keywords: string[];
    answer: () => string;
};

const projectBySlug = (slug: string) => projects.find((item) => item.slug === slug)!;
const REACH_HIM = `You can reach him at ${content.contact.email} or ${content.contact.phone}.`;
const roleAt = (company: string) => experience.find((item) => item.company.includes(company))!;
const studies = education[0];

const describe = (project: ProjectItem) =>
    `${project.title}: ${project.description} Built with ${project.stack.join(', ')}.`;

const INTENTS: Intent[] = [
    {
        keywords: ['now', 'currently', 'current', 'today', 'these days', 'right now', 'lately'],
        answer: () =>
            `Arjun just finished his master's in Computer Science at Stevens (${studies.grade}) and is a course assistant there. The rest of his time goes into his own AI products, mainly ${projects.map((item) => item.title).join(' and ')}.`,
    },
    {
        keywords: ['joola', 'joola intern', 'at joola', 'sport squad', 'shopify', 'paddle'],
        answer: () => {
            const role = roleAt('JOOLA');
            return `Arjun was a ${role.role} at ${role.company} (${role.period}), working on ${role.focus}.\n${role.points
                .map((point) => `• ${plain(point)}`)
                .join('\n')}`;
        },
    },
    {
        keywords: ['study buddy', 'study app', 'flashcard', 'quiz', 'lecture', 'pdf', 'langchain'],
        answer: () => describe(projectBySlug('ai-study-buddy')),
    },
    {
        keywords: ['enterpriseiq', 'enterprise', 'rag', 'retrieval', 'permission', 'pgvector', 'citation', 'hybrid search', 'restricted', 'private', 'leak', 'access control'],
        answer: () => describe(projectBySlug('enterpriseiq')),
    },
    {
        keywords: ['project', 'projects', 'built', 'build', 'portfolio work', 'work on'],
        answer: () =>
            `Arjun has ${projects.length} featured projects:\n${projects
                .map((item) => `• ${item.title}: ${item.tagline}`)
                .join('\n')}`,
    },
    {
        keywords: ['demo', 'try it', 'source code', 'github', 'repo'],
        answer: () =>
            `The code is public, and both projects have a demo:\n${projects
                .map((item) => `• ${item.title}: ${item.demo} (code: ${item.repo})`)
                .join('\n')}`,
    },
    {
        keywords: ['stack', 'tech', 'technolog', 'skill', 'language', 'tools', 'framework', 'know'],
        answer: () =>
            `Arjun's stack:\n${skills
                .map((group) => `• ${group.title}: ${group.items.map((skill) => skill.name).join(', ')}`)
                .join('\n')}`,
    },
    {
        keywords: ['experience', 'worked', 'job', 'intern', 'career'],
        answer: () =>
            `Arjun's experience:\n${experience
                .map((item) => `• ${item.role} at ${item.company} (${item.period}): ${item.focus}`)
                .join('\n')}`,
    },
    {
        keywords: ['tcs', 'tcs intern', 'at tcs', 'tata', 'power bi', 'dashboard', 'dax'],
        answer: () => {
            const role = roleAt('TCS');
            return `Arjun was an ${role.role} at ${role.company} (${role.period}).\n${role.points
                .map((point) => `• ${plain(point)}`)
                .join('\n')}`;
        },
    },
    {
        keywords: ['teach', 'teaching', 'grader', 'grading', 'course assistant', 'cs 555', 'agile', 'scrum', 'do at stevens', 'work at stevens'],
        answer: () => {
            const role = roleAt('Stevens');
            return `At Stevens, Arjun has been:\n${role.roles!.map((item) => `• ${item.title} (${item.period})`).join('\n')}`;
        },
    },
    {
        keywords: ['education', 'school', 'university', 'degree', 'gpa', 'college', 'stevens', 'cvr', 'graduat', 'master', 'coursework'],
        answer: () =>
            `Education:\n${education
                .map((item) => `• ${item.degree} at ${item.school}, ${item.grade} (${item.period})`)
                .join('\n')}`,
    },
    {
        keywords: ['certification', 'certificate', 'certified', 'aws academy', 'google cyber'],
        answer: () =>
            `Certificates:\n${certifications.map((item) => `• ${item.name} (${item.issuer})`).join('\n')}`,
    },
    {
        keywords: ['resume', 'cv', 'download'],
        answer: () =>
            `Arjun's resume is in the Certificates section of this site (${content.resume.filename}). It covers his education, experience, projects, and skills on one page.`,
    },
    {
        keywords: ['hire', 'hiring', 'available', 'availability', 'opportunit', 'looking for', 'open to'],
        answer: () =>
            `Arjun isn't actively looking for a new role right now, but he's always happy to talk about AI and engineering. ${REACH_HIM}`,
    },
    {
        keywords: ['contact', 'reach', 'touch', 'email', 'phone', 'linkedin', 'where is he', 'does he live', 'location'],
        answer: () => `${REACH_HIM} He's based in ${content.contact.location}.`,
    },
    {
        keywords: ['who', 'about', 'yourself', 'himself', 'background', 'introduce'],
        answer: () =>
            `Arjun is an AI engineer in ${content.contact.location}. He finished his master's in Computer Science at Stevens in December 2026 (${studies.grade}), interned at JOOLA building AI features for their Shopify store, and builds his own AI products like ${projects[0].title}.`,
    },
    {
        keywords: ['architecture', 'design', 'pipeline', 'how does it work', 'how it works'],
        answer: () =>
            `In short:\n${projects
                .map((item) => `• ${item.title}: ${item.case_study.steps.map((step) => step.title).join(' → ')}`)
                .join('\n')}\nEach project has its own page here with the full design, results, and limits.`,
    },
];

const FALLBACK = `I can answer questions about Arjun's projects, tech stack, experience, education, certifications, or availability. For anything else, email him at ${content.contact.email}.`;

/**
 * Keyword-scored answers used when no ANTHROPIC_API_KEY is configured, or when
 * the API call fails — so the assistant is never a dead input box.
 */
export function answerLocally(question: string): string {
    const query = question.toLowerCase();

    let best: { score: number; intent: Intent | null } = { score: 0, intent: null };

    for (const intent of INTENTS) {
        const score = intent.keywords.reduce(
            (total, keyword) => (query.includes(keyword) ? total + keyword.length : total),
            0,
        );
        if (score > best.score) best = { score, intent };
    }

    return best.intent ? best.intent.answer() : FALLBACK;
}
