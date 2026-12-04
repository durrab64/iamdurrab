import type { CSSProperties } from 'react'
import { Mail } from 'lucide-react'
import { GithubIcon, LinkedinIcon } from '../BrandIcons'
import { socialLinks, type SocialLink, type SocialPlatform } from '../../data/socials'

function PlatformGlyph({ platform, size }: { platform: SocialPlatform; size: number }) {
  if (platform === 'github') return <GithubIcon size={size} />
  if (platform === 'linkedin') return <LinkedinIcon size={size} />
  return <Mail size={size} strokeWidth={1.8} aria-hidden="true" />
}

export function SocialIcon({ link }: { link: SocialLink }) {
  const ariaLabel =
    link.ariaLabel ?? (link.external ? `${link.label} (opens in a new tab)` : link.label)

  return (
    <a
      href={link.href}
      aria-label={ariaLabel}
      className="social-icon"
      style={
        {
          '--social-brand': link.brand,
          '--social-glow': link.glow,
        } as CSSProperties
      }
      {...(link.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    >
      <span className="social-icon__fill" aria-hidden="true" />
      <span className="social-icon__glyph" aria-hidden="true">
        <PlatformGlyph platform={link.id} size={18} />
      </span>
    </a>
  )
}

export function SocialLinks({ className = '' }: { className?: string }) {
  return (
    <ul className={`social-links ${className}`.trim()} aria-label="Social links">
      {socialLinks.map((link) => (
        <li key={link.id}>
          <SocialIcon link={link} />
        </li>
      ))}
    </ul>
  )
}
