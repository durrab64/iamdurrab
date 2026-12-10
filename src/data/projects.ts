export type Project = {
  id: string
  name: string
  tagline: string
  description: string
  tags: string[]
  url?: string
  github?: string
  author: string
  year: string
  image?: string
  imageWidth?: number
  imageAlt?: string
  imagePosition?: string
  metric?: string
  kind: 'product' | 'system'
  featured?: boolean
}

export const projects: Project[] = [
  {
    id: 'mytekken8mains',
    name: 'MyTekken8Mains',
    tagline: 'Tekken 8 roster showcase',
    description:
      'A personal roster site for the characters I play in Tekken 8, built around advanced Three.js shaders and 3D presentation. Each fighter gets a dedicated stage, signature formation, and notes.',
    tags: ['TypeScript', 'React', 'Vite', 'Three.js', 'WebGL', 'Shaders'],
    url: 'https://mytekken8mains.web.app',
    github: 'https://github.com/durrab64/MyTekken8Mains',
    author: 'Muhammad Durrab Rehan',
    year: '2026',
    image: '/images/work-tekken8mains.jpg',
    imageWidth: 1440,
    imageAlt: 'MyTekken8Mains homepage with Tekken 8 roster artwork',
    kind: 'product',
    featured: true,
  },
  {
    id: 'dealsonwheels',
    name: 'Deals on Wheels',
    tagline: 'Vehicle marketplace prototype',
    description:
      'A marketplace prototype for buying, selling, and customising vehicles. React frontend with Firebase authentication, Firestore listings, and Storage-backed media.',
    tags: ['React', 'JavaScript', 'Vite', 'Tailwind CSS', 'Framer Motion', 'GSAP', 'Firebase'],
    github: 'https://github.com/durrab64/DealsonWheels',
    author: 'Muhammad Durrab Rehan',
    year: '2025',
    image: '/images/work-deals-on-wheels.jpg',
    imageWidth: 1200,
    imageAlt: 'Deals on Wheels — dark automotive project artwork',
    imagePosition: '50% 58%',
    kind: 'product',
  },
  {
    id: 'sledgeclassroom',
    name: 'Sledge Classroom',
    tagline: 'Semester study workspace',
    description:
      'A study workspace that organises semester courses, labs, notes, and past papers into one fast, login-free archive for Computer Science students.',
    tags: ['TypeScript', 'React', 'Firebase', 'Realtime Database'],
    url: 'https://sledge-classroom.web.app',
    github: 'https://github.com/durrab64/sledge-classroom',
    author: 'Muhammad Durrab Rehan',
    year: '2026',
    image: '/images/work-sledge-classroom.jpg',
    imageWidth: 1440,
    imageAlt: 'Sledge Classroom homepage with course archive navigation',
    kind: 'product',
  },
]
