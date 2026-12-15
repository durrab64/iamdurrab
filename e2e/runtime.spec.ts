import { expect, test } from '@playwright/test'

declare global {
  interface Window {
    __draws: number
    __drawFrameTimes: number[]
    __pollCount: number
    __gl?: WebGL2RenderingContext
    __lose?: WEBGL_lose_context
  }
}

const activeProjectName = (page: import('@playwright/test').Page) =>
  page.locator('.project-card button[aria-pressed="true"] span').nth(1).textContent()

/** Counts style mutations on the rotation progress bar for a window of time. */
function countProgressMutations(page: import('@playwright/test').Page, ms: number) {
  return page.evaluate(
    (ms) =>
      new Promise<number>((resolve) => {
        const bar = document.querySelector('.project-progress')
        if (!bar) {
          resolve(-1)
          return
        }
        let count = 0
        const observer = new MutationObserver((list) => {
          count += list.length
        })
        observer.observe(bar, { attributes: true, attributeFilter: ['style'] })
        setTimeout(() => {
          observer.disconnect()
          resolve(count)
        }, ms)
      }),
    ms,
  )
}

function countDraws(page: import('@playwright/test').Page, ms: number) {
  return page.evaluate(
    (ms) =>
      new Promise<number>((resolve) => {
        const start = window.__draws
        setTimeout(() => resolve(window.__draws - start), ms)
      }),
    ms,
  )
}

test.describe('runtime reliability', () => {
  test('project rotation and progress pause offscreen and resume', async ({ page }) => {
    await page.setViewportSize({ width: 1350, height: 420 })
    await page.goto('/')
    await expect(page.locator('.project-card')).toBeVisible()
    await page.waitForTimeout(1200)

    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    await page.waitForTimeout(900)

    const before = await activeProjectName(page)
    const offscreenMutations = await countProgressMutations(page, 1200)
    await page.waitForTimeout(2600)
    const after = await activeProjectName(page)

    expect(offscreenMutations).toBe(0)
    expect(after).toBe(before)

    await page.locator('.project-card').scrollIntoViewIfNeeded()
    await page.waitForTimeout(900)
    const visibleMutations = await countProgressMutations(page, 1200)
    expect(visibleMutations).toBeGreaterThan(5)
  })

  test('hero shader stops rendering offscreen and resumes without duplicate loops', async ({ page }) => {
    await page.addInitScript(() => {
      // Tag every draw with the animation-frame timestamp so two concurrent
      // RAF chains would be detectable as two draws in the same frame.
      window.__draws = 0
      window.__drawFrameTimes = []
      let currentFrame: number | null = null
      const originalRaf = window.requestAnimationFrame
      const proto = WebGL2RenderingContext.prototype
      const originalDraw = proto.drawArrays

      window.requestAnimationFrame = function (callback: FrameRequestCallback) {
        return originalRaf.call(window, (time) => {
          currentFrame = time
          callback(time)
          currentFrame = null
        })
      }
      proto.drawArrays = function (mode, first, count) {
        window.__draws++
        if (currentFrame !== null) window.__drawFrameTimes.push(currentFrame)
        return originalDraw.call(this, mode, first, count)
      }
    })
    await page.setViewportSize({ width: 1350, height: 420 })
    await page.goto('/')
    await expect(page.locator('.hero-symbiote[data-ready="true"]')).toHaveCount(1, { timeout: 20000 })

    expect(await countDraws(page, 2000)).toBeGreaterThan(0)

    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    await page.waitForTimeout(900)
    expect(await countDraws(page, 1500)).toBe(0)

    for (let cycle = 0; cycle < 4; cycle++) {
      await page.evaluate(() => window.scrollTo(0, 0))
      await page.waitForTimeout(400)
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
      await page.waitForTimeout(400)
    }

    await page.evaluate(() => {
      window.scrollTo(0, 0)
      window.__drawFrameTimes = []
    })
    await page.waitForTimeout(900)
    expect(await countDraws(page, 2000)).toBeGreaterThan(0)

    const frameTimes = await page.evaluate(() => window.__drawFrameTimes)
    expect(frameTimes.length).toBeGreaterThan(0)
    expect(new Set(frameTimes).size).toBe(frameTimes.length)
  })

  test('WebGL surface recovers after context restoration', async ({ page }) => {
    const errors: string[] = []
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
    page.on('pageerror', (error) => errors.push(String(error)))

    await page.setViewportSize({ width: 1350, height: 940 })
    await page.goto('/')
    await expect(page.locator('.hero-symbiote[data-ready="true"]')).toHaveCount(1, { timeout: 20000 })

    const cycles = 3
    let restored = 0
    for (let cycle = 0; cycle < cycles; cycle++) {
      await page.evaluate(() => {
        const canvas = document.querySelector<HTMLCanvasElement>('.hero-symbiote')
        if (!canvas) throw new Error('canvas missing')
        const gl = canvas.getContext('webgl2')
        if (!gl) throw new Error('webgl2 missing')
        const lose = gl.getExtension('WEBGL_lose_context')
        if (!lose) throw new Error('WEBGL_lose_context missing')
        window.__gl = gl
        window.__lose = lose
        lose.loseContext()
      })

      await expect(page.locator('.hero-symbiote')).not.toHaveAttribute('data-ready', 'true')
      await expect
        .poll(
          () =>
            page
              .locator('.hero-symbiote')
              .evaluate((canvas) => getComputedStyle(canvas).opacity),
          { timeout: 4000 },
        )
        .toBe('0')

      await page.evaluate(() => window.__lose?.restoreContext())

      try {
        await expect(page.locator('.hero-symbiote[data-ready="true"]')).toHaveCount(1, { timeout: 15000 })
        restored++
      } catch {
        // counted below; keep trying the remaining cycles
      }
    }

    expect(restored).toBe(cycles)
    expect(errors).toEqual([])
  })

  test('navigating away during context loss cleans up', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(String(error)))

    await page.goto('/')
    await expect(page.locator('.hero-symbiote[data-ready="true"]')).toHaveCount(1, { timeout: 20000 })
    await page.evaluate(() => {
      const canvas = document.querySelector<HTMLCanvasElement>('.hero-symbiote')
      const gl = canvas?.getContext('webgl2')
      gl?.getExtension('WEBGL_lose_context')?.loseContext()
    })
    await page.goto('/blog')
    await expect(page.locator('canvas')).toHaveCount(0)
    expect(errors).toEqual([])
  })

  test('shader compilation polling is bounded', async ({ page }) => {
    await page.addInitScript(() => {
      const COMPLETION_STATUS_KHR = 0x91b1 // KHR_parallel_shader_compile
      window.__pollCount = 0
      const proto = WebGL2RenderingContext.prototype
      const originalGetProgramParameter = proto.getProgramParameter

      proto.getProgramParameter = function (program: WebGLProgram, pname: number) {
        if (pname === COMPLETION_STATUS_KHR) {
          window.__pollCount++
          return false
        }
        return originalGetProgramParameter.call(this, program, pname)
      }
    })

    await page.goto('/')

    const parallelCompile = await page.evaluate(() => {
      const canvas = document.createElement('canvas')
      const gl = canvas.getContext('webgl2')
      return gl ? gl.getExtension('KHR_parallel_shader_compile') !== null : false
    })
    test.skip(!parallelCompile, 'KHR_parallel_shader_compile is not available in this browser')

    const readPollCount = () => page.evaluate(() => window.__pollCount)

    // The deadline is 5s from link start, which may begin well after load on
    // a loaded machine, so wait for the counter to stabilize instead of
    // hard-coding wall-clock offsets.
    await expect.poll(readPollCount, { timeout: 20000, intervals: [500] }).toBeGreaterThan(0)
    await expect
      .poll(
        async () => {
          const before = await readPollCount()
          await page.waitForTimeout(1500)
          return (await readPollCount()) === before
        },
        { timeout: 20000 },
      )
      .toBe(true)

    const settled = await readPollCount()
    await page.waitForTimeout(1500)
    expect(await readPollCount()).toBe(settled)

    await expect(page.locator('.hero-symbiote')).not.toHaveAttribute('data-ready', 'true')
    await expect(page.locator('h1')).toBeVisible()
  })
})
