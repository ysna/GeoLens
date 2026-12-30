import type { Href } from 'expo-router';

/**
 * GeoLens Classroom: five free lessons (teacher PDFs in docs/classroom/). Each lesson lists the
 * app screens it uses. "sample" = start the offline sample specimen.
 */

/**
 * Teacher PDFs, served from the repo's docs/ folder by GitHub Pages. These links work once the
 * GitHub repo is public and Pages is enabled for docs/ (same place as privacy.html).
 */
export const CLASSROOM_BASE_URL = 'https://ysna.github.io/GeoLens/classroom/';
export const CLASSROOM_PACKAGE_PDF = 'GeoLens-Classroom-Complete-Package.pdf';
export const CLASSROOM_TEACHER_GUIDE_PDF = 'GeoLens-Classroom-00-Teacher-Guide.pdf';
export const classroomUrl = (file: string) => `${CLASSROOM_BASE_URL}${encodeURIComponent(file)}`;

export type LessonLink = { label: string; href: Href | 'sample' };

export type Lesson = {
  n: number;
  title: string;
  grades: string;
  minutes: number;
  goal: string;
  pdf: string;
  links: LessonLink[];
};

const SAMPLE: LessonLink = { label: 'Try a sample', href: 'sample' };
const LOOKALIKES: LessonLink = { label: 'Look-alikes', href: '/lookalikes' };
const NEAR: LessonLink = { label: 'Near you', href: '/minerals-near' };
const USES: LessonLink = { label: 'Everyday minerals', href: '/uses' };
const SAFETY: LessonLink = { label: 'Safety · Can I collect?', href: '/safety' };
const MISSIONS: LessonLink = { label: 'Field missions', href: '/missions' };
const ACCURACY: LessonLink = { label: 'Accuracy Lab', href: '/study/analysis' };
const MYSTERY: LessonLink = { label: 'Mystery mineral', href: '/discovery' };

export const LESSONS: Lesson[] = [
  {
    n: 1,
    title: 'Think Like a Mineralogist',
    grades: '5–8',
    minutes: 30,
    goal: 'Identify a mystery mineral step by step from observations and simple tests.',
    pdf: 'GeoLens-Classroom-01-Lesson-1-Think-Like-a-Mineralogist.pdf',
    links: [SAMPLE, MYSTERY, LOOKALIKES],
  },
  {
    n: 2,
    title: 'When AI Gets It Wrong',
    grades: '7–12',
    minutes: 45,
    goal: 'Treat a photo ID as a hypothesis and test it with physical evidence.',
    pdf: 'GeoLens-Classroom-02-Lesson-2-When-AI-Gets-It-Wrong.pdf',
    links: [SAMPLE, LOOKALIKES, ACCURACY],
  },
  {
    n: 3,
    title: 'The Geology Beneath Your Feet',
    grades: '6–12',
    minutes: 45,
    goal: 'Read the local bedrock map, place it in deep time, and check it outside.',
    pdf: 'GeoLens-Classroom-03-Lesson-3-Geology-Beneath-Your-Feet.pdf',
    links: [NEAR, MISSIONS],
  },
  {
    n: 4,
    title: 'From Minerals to Modern Technology',
    grades: '7–12',
    minutes: 45,
    goal: 'Trace the minerals in phones, EVs and turbines; weigh mining against recycling.',
    pdf: 'GeoLens-Classroom-04-Lesson-4-Minerals-to-Modern-Technology.pdf',
    links: [USES],
  },
  {
    n: 5,
    title: 'Responsible Rockhounding',
    grades: '5–12',
    minutes: 30,
    goal: 'Learn who manages the land, when collecting is allowed, and how to stay safe.',
    pdf: 'GeoLens-Classroom-05-Lesson-5-Responsible-Rockhounding.pdf',
    links: [SAFETY, MISSIONS],
  },
];
