import { profiles } from './profiles'

const profile = profiles[0]

export type SocialPlatform = 'github' | 'linkedin' | 'email'

export type SocialLink = {
  id: SocialPlatform
  label: string
  href: string
  brand: string
  glow: string
  external: boolean
  ariaLabel?: string
}

const links: SocialLink[] = []

if (profile.links.github) {
  links.push({
    id: 'github',
    label: 'GitHub',
    href: profile.links.github,
    brand: '#3a414b',
    glow: 'rgba(216, 214, 229, 0.26)',
    external: true,
  })
}

if (profile.links.linkedin) {
  links.push({
    id: 'linkedin',
    label: 'LinkedIn',
    href: profile.links.linkedin,
    brand: '#0a66c2',
    glow: 'rgba(10, 102, 194, 0.42)',
    external: true,
  })
}

links.push({
  id: 'email',
  label: 'Email',
  ariaLabel: `Email ${profile.email}`,
  href: `mailto:${profile.email}`,
  brand: '#c2410c',
  glow: 'rgba(194, 65, 12, 0.32)',
  external: false,
})

export const socialLinks = links
