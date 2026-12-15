import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createShaderProgramAsync } from './webgl'

const COMPLETION_STATUS_KHR = 0x91b1

function createStubContext(completion: () => boolean) {
  const deleted: unknown[] = []
  let completionQueries = 0
  const program = { id: 'program' }

  const context = {
    VERTEX_SHADER: 0x8b31,
    FRAGMENT_SHADER: 0x8b30,
    COMPILE_STATUS: 0x8b81,
    LINK_STATUS: 0x8b82,
    createShader: vi.fn(() => ({})),
    shaderSource: vi.fn(),
    compileShader: vi.fn(),
    getShaderParameter: vi.fn(() => true),
    deleteShader: vi.fn(),
    createProgram: vi.fn(() => program),
    attachShader: vi.fn(),
    linkProgram: vi.fn(),
    getExtension: vi.fn((name: string) =>
      name === 'KHR_parallel_shader_compile' ? { COMPLETION_STATUS_KHR } : null,
    ),
    getProgramParameter: vi.fn((_program: unknown, pname: number) => {
      if (pname === COMPLETION_STATUS_KHR) {
        completionQueries++
        return completion()
      }
      return true
    }),
    isContextLost: vi.fn(() => false),
    deleteProgram: vi.fn((value: unknown) => deleted.push(value)),
  }

  return {
    context: context as unknown as WebGL2RenderingContext,
    deleted,
    queries: () => completionQueries,
  }
}

describe('createShaderProgramAsync', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'performance'] })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('abandons a program whose driver never reports completion', async () => {
    const { context, deleted, queries } = createStubContext(() => false)
    const pending = createShaderProgramAsync(context, 'vertex', 'fragment')

    await vi.advanceTimersByTimeAsync(6000)
    await expect(pending).resolves.toBeNull()

    expect(deleted).toHaveLength(1)
    const finalQueries = queries()
    expect(finalQueries).toBeGreaterThan(0)

    await vi.advanceTimersByTimeAsync(3000)
    expect(queries()).toBe(finalQueries)
  })

  it('resolves once the driver reports completion', async () => {
    let complete = false
    const { context, deleted } = createStubContext(() => complete)
    const pending = createShaderProgramAsync(context, 'vertex', 'fragment')

    await vi.advanceTimersByTimeAsync(300)
    complete = true
    await vi.advanceTimersByTimeAsync(300)

    const result = await pending
    expect(result).not.toBeNull()
    expect(result?.uniforms).toBeInstanceOf(Map)
    expect(deleted).toHaveLength(0)
  })
})
