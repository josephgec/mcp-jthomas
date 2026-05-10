export type Bio = { short: string; long: string };

export type Role = {
  company: string;
  role: string;
  location: string;
  start_year: number;
  end_year: number | null;
  blurb?: string;
};

export type Education = {
  institution: string;
  degree: string;
  field?: string;
  year: number;
  gpa?: string;
  thesis?: string;
};

export type Publication = {
  id: string;
  title: string;
  authors: string[];
  venue: string;
  year: number;
  kind: "patent" | "conference" | "book_chapter" | "thesis" | "talk";
  citations?: number;
  url?: string;
};

export type Essay = {
  slug: string;
  title: string;
  date: string;
  tags: string[];
  summary: string;
  body_text: string;
  body_html: string;
  url: string;
};

export type Project = {
  name: string;
  description: string;
  tags: string[];
  url?: string;
};

export type GithubRepo = {
  name: string;
  language: string;
  description: string;
  url: string;
};

export type ServiceEntry = {
  role: string;
  venue: string;
  url?: string;
};

export type Consulting = {
  summary: string;
  topics: string[];
  contact: string;
};

export type CvMeta = {
  name: string;
  headline: string;
  location: string;
  email: string;
  links: {
    linkedin: string;
    scholar: string;
    github: string;
  };
};

export type Content = {
  bio: Bio;
  work_experience: Role[];
  education: Education[];
  publications: Publication[];
  essays: Essay[];
  projects: Project[];
  github_repos: GithubRepo[];
  service: ServiceEntry[];
  consulting: Consulting;
  cv_meta: CvMeta;
  generated_at: string;
};
