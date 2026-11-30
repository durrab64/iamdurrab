// Verified skills from Muhammad Durrab Rehan's LinkedIn profile.
// Grouped into readable categories for the portfolio.

export const skillGroups = [
  {
    title: 'Frontend',
    items: ['HTML', 'CSS', 'JavaScript (Intermediate)', 'React', 'TypeScript'],
  },
  {
    title: 'Backend',
    items: [
      '.NET Core',
      '.NET Framework',
      'Spring Boot',
      'Spring Security',
      'REST APIs',
      'JSON Web Token (JWT)',
      'Object-Oriented Programming (OOP)',
      'Memory Management',
      'Git',
      'GitHub',
    ],
  },
  {
    title: 'AI & Modern Development',
    items: [
      'Model Context Protocol (MCP)',
      'GitHub Model Context Protocol (MCP)',
      'AI Pair Programming',
      'AI-Assisted Programming',
      'Claude Code',
    ],
  },
  {
    title: 'Databases',
    items: [
      'SQL (Intermediate)',
      'Microsoft SQL Server',
      'Firebase',
      'Relational Databases',
      'Database Management Systems (DBMS)',
    ],
  },
  {
    title: 'Programming Languages',
    items: ['C++', 'C#', 'Java', 'Python'],
  },
  {
    title: 'Creative Tools',
    items: ['Adobe Photoshop', 'Adobe Illustrator', 'Adobe After Effects', 'Topaz'],
  },
]

export const allSkills = skillGroups.flatMap((group) => group.items)
