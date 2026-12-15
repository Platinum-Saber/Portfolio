/**
 * Work experience - one source for `/about` and anything else that lists it.
 *
 * Written for a reader who has never worked in finance. Company-internal
 * system names, topic names and architecture specifics are deliberately left
 * out: the internship's work belongs to the company, and a portfolio only
 * needs to show what kind of problem was solved and with which tools. Every
 * line here is checkable against the CS3993 industrial training report.
 */
export type WorkItem = { title: string; body: string };

export type Experience = {
  role: string;
  company: string;
  team: string;
  location: string;
  period: string;
  summary: string;
  work: WorkItem[];
  stack: string[];
  /** Case study with more detail, if one exists. */
  caseStudy?: string;
};

export const EXPERIENCE: Experience[] = [
  {
    role: 'Intern Software Engineer',
    company: 'GTN Technologies',
    team: 'Market Backend team',
    location: 'Colombo, Sri Lanka',
    period: 'Nov 2025 – May 2026',
    summary:
      'Six months on the backend team behind a global trading and investment platform - the systems that take live prices from stock exchanges around the world and deliver them to trading apps.',
    work: [
      {
        title: 'Testing tool for live price feeds',
        body: 'A web app that lets testers and developers run scripted checks against the live price connection that trading apps use: it logs in, subscribes to prices and confirms each kind of message arrives correctly. Each user\'s test runs are queued, set up from simple configuration files and archived to cloud storage for later review.',
      },
      {
        title: 'Shared data-quality library and monitoring dashboards',
        body: 'A shared Java library that decides whether market data is healthy: which exchanges should be open right now, and which prices have stopped updating. Several monitoring tools now share one set of rules instead of each keeping its own. I connected it to two dashboards and added live market status, secure login and a history of past checks.',
      },
      {
        title: 'Real-time trading statistics service',
        body: 'A service that keeps a running average trade price for thousands of stocks, updated the moment each trade happens. I benchmarked several designs on the busiest stocks before choosing one, connected it to the existing data platform, and built tools that checked its results figure by figure against the system it replaced.',
      },
    ],
    stack: [
      'Java',
      'Spring Boot',
      'Apache Kafka',
      'Redis / Lua',
      'PostgreSQL',
      'WebSocket / STOMP',
      'React',
      'Spring Security / JWT',
      'AWS S3',
      'Docker',
      'JUnit',
      'Python · pandas',
    ],
    caseStudy: '/projects/market-data-backend',
  },
];
