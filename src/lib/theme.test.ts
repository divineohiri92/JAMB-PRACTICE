import assert from 'node:assert/strict'
import test from 'node:test'
import { resolveThemePreference } from './theme'

test('a saved theme overrides the operating system preference', () => {
  assert.equal(resolveThemePreference('dark', false), 'dark')
  assert.equal(resolveThemePreference('light', true), 'light')
})

test('the operating system preference is used when no valid theme is saved', () => {
  assert.equal(resolveThemePreference(null, true), 'dark')
  assert.equal(resolveThemePreference(null, false), 'light')
  assert.equal(resolveThemePreference('system', true), 'dark')
})
