export type Profile = {
  id: string
  name: string
  shortName: string
  title: string
  bio: string
  longBio: string
  email: string
  links: { github?: string; linkedin?: string }
  focus: string[]
  skills: string[]
  accent: string
}

export const profiles: Profile[] = [
  {
    id: 'me',
    name: 'Muhammad Durrab Rehan',
    shortName: 'Durrab',
    title: 'Full Stack Developer',
    bio: 'I build web experiences, experiment with creative technologies, and turn ideas into working products.',
    longBio:
      'I work across the interface and the systems behind it — designing frontends, shaping APIs, and structuring the data underneath. I care about clean architecture, considered detail, and software that is simple to use and built to last. My interests span full-stack web development, system design, and AI-assisted workflows, with creative experiments in 3D and visual design along the way.',
    email: 'mhdurrabrehan@gmail.com',
    links: {
      github: 'https://github.com/durrab64',
      linkedin: 'https://www.linkedin.com/in/muhammad-durrab-rehan-07b334328/',
    },
    focus: ['Web Development', 'System Architecture', 'AI-assisted Development'],
    skills: [
      'Model Context Protocol (MCP)',
      'GitHub Model Context Protocol (MCP)',
      'AI Pair Programming',
      'AI-Assisted Programming',
      'Claude Code',
      'HTML',
      'CSS',
      'JavaScript (Intermediate)',
      'React',
      'TypeScript',
      'C++',
      'C#',
      'Java',
      'Python',
      '.NET Core',
      '.NET Framework',
      'Spring Boot',
      'Spring Security',
      'REST APIs',
      'JSON Web Token (JWT)',
      'Object-Oriented Programming (OOP)',
      'Memory Management',
      'SQL (Intermediate)',
      'Microsoft SQL Server',
      'Firebase',
      'Git',
      'GitHub',
      'Adobe Photoshop',
      'Adobe Illustrator',
      'Adobe After Effects',
      'Topaz',
    ],
    accent: 'from-[var(--royal)] to-[var(--violet)]',
  },
]
