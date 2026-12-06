import { parseConfiguration } from './config'
import type { Configuration } from './types'

export interface SharePayload {
  name: string
  config: Configuration
}

export interface SavedProject extends SharePayload {
  id: string
  savedAt: string
}

const STORAGE_KEY = 'adhavan.projects.v1'
const MAX_PROJECTS = 30

export function sanitizeName(value: unknown): string {
  if (typeof value !== 'string') return ''
  return value.replace(/\s+/g, ' ').trim().slice(0, 80)
}

function toBase64Url(value: string): string {
  const bytes = new TextEncoder().encode(value)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

function fromBase64Url(value: string): string {
  const normalised = value.replace(/-/g, '+').replace(/_/g, '/')
  const padding = '='.repeat((4 - (normalised.length % 4)) % 4)
  const binary = atob(normalised + padding)
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

export function encodeShare(payload: SharePayload): string {
  return toBase64Url(JSON.stringify({ n: sanitizeName(payload.name), c: payload.config }))
}

export function decodeShare(value: string | null | undefined): SharePayload | null {
  if (!value) return null
  try {
    const parsed = JSON.parse(fromBase64Url(value)) as { n?: unknown; c?: unknown }
    const config = parseConfiguration(parsed.c)
    if (!config) return null
    return { name: sanitizeName(parsed.n), config }
  } catch {
    return null
  }
}

export interface ShareRoute {
  id: string
  payload: SharePayload | null
}

export function parseShareRoute(pathname: string, search: string, baseUrl: string): ShareRoute | null {
  const base = baseUrl.replace(/\/$/, '')
  let rest = pathname
  if (base && rest.startsWith(base)) rest = rest.slice(base.length)
  rest = rest.replace(/\/index\.html$/, '')
  const match = rest.match(/^\/project\/([A-Za-z0-9-]{4,40})\/?$/)
  if (!match) return null
  const params = new URLSearchParams(search)
  return { id: match[1], payload: decodeShare(params.get('c')) }
}

export function buildShareUrl(id: string, payload: SharePayload): string {
  const base = import.meta.env.BASE_URL
  return `${window.location.origin}${base}project/${encodeURIComponent(id)}?c=${encodeShare(payload)}`
}

export function createProjectId(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = new Uint32Array(6)
  crypto.getRandomValues(bytes)
  let id = 'AD-'
  for (const value of bytes) id += alphabet[value % alphabet.length]
  return id
}

function readStore(): Record<string, SavedProject> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object') return {}
    return parsed as Record<string, SavedProject>
  } catch {
    return {}
  }
}

export function loadLocalProject(id: string): SavedProject | null {
  const projects = readStore()
  const project = projects[id]
  if (!project) return null
  const config = parseConfiguration(project.config)
  if (!config) return null
  return { id: project.id, name: sanitizeName(project.name), config, savedAt: project.savedAt }
}

export function saveLocalProject(project: SavedProject): boolean {
  try {
    const projects = readStore()
    projects[project.id] = project
    const recent = Object.values(projects)
      .sort((a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime())
      .slice(0, MAX_PROJECTS)
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(Object.fromEntries(recent.map((item) => [item.id, item]))),
    )
    return true
  } catch {
    return false
  }
}
