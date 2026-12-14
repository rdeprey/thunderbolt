/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

import { expect, test } from './test'
import { loginViaEmailCode } from './helpers'

const conversation = (id: string, title: string) => ({
  id,
  title,
  create_time: 1700000000,
  current_node: 'answer',
  mapping: {
    question: {
      parent: null,
      message: { author: { role: 'user' }, content: { content_type: 'text', parts: ['Import test question'] } },
    },
    answer: {
      parent: 'question',
      message: { author: { role: 'assistant' }, content: { content_type: 'text', parts: ['Import test answer'] } },
    },
  },
})

const jsonFile = (name: string, payload: unknown) => ({
  name,
  mimeType: 'application/json',
  buffer: Buffer.from(JSON.stringify(payload)),
})

test('previews, cancels, reselects and imports split ChatGPT files', async ({ page }) => {
  await loginViaEmailCode(page)
  await page.goto('/settings/preferences')
  const input = page.getByLabel('Choose import files', { exact: true })
  const files = [
    jsonFile('conversations-001.json', [conversation('one', 'ChatGPT imported one')]),
    jsonFile('conversations-002.json', [conversation('two', 'ChatGPT imported two')]),
  ]
  await input.setInputFiles(files)
  const dialog = page.getByRole('alertdialog', { name: 'Import these conversations?' })
  await expect(dialog).toContainText('2 readable conversations')
  await expect(dialog).toContainText('4 messages will be imported')
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click()
  await expect(dialog).not.toBeVisible()
  await expect(page.locator('#import-data-success')).not.toBeVisible()
  await input.setInputFiles(files)
  await dialog.getByRole('button', { name: 'Import', exact: true }).click()
  await expect(page.locator('#import-data-success')).toContainText('Imported 6 rows')
  await page.goto('/')
  await page.getByText('ChatGPT imported one', { exact: true }).click()
  await expect(page.getByText('Import test question', { exact: true })).toBeVisible()
  await expect(page.getByText('Import test answer', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByText('Import test answer', { exact: true })).toBeVisible()
})

test('rejects malformed exports and still accepts native backups', async ({ page }) => {
  await loginViaEmailCode(page)
  await page.goto('/settings/preferences')
  const input = page.getByLabel('Choose import files', { exact: true })
  await input.setInputFiles(jsonFile('conversations.json', [conversation('one', 'Valid'), { title: 'Invalid' }]))
  await expect(page.locator('#import-data-error')).toContainText('missing its message mapping')
  await expect(page.getByRole('alertdialog')).not.toBeVisible()
  await input.setInputFiles(
    jsonFile('backup.json', {
      format: 'thunderbolt-export',
      schemaVersion: 1,
      tables: { chat_threads: [{ id: 'native-import-test', title: 'Native backup' }] },
    }),
  )
  const dialog = page.getByRole('alertdialog', { name: 'Import this backup?' })
  await dialog.getByRole('button', { name: 'Import', exact: true }).click()
  await expect(page.locator('#import-data-success')).toContainText('Imported 1 row')
})
