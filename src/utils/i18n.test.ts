import test from 'node:test';
import assert from 'node:assert/strict';
import { TRANSLATIONS, t, translateProjectStatus } from './i18n';

test('All English translation keys exist in Hindi and Marathi', () => {
  const enKeys = Object.keys(TRANSLATIONS.en);
  for (const key of enKeys) {
    assert.ok(TRANSLATIONS.hi[key], `Missing Hindi key: ${key}`);
    assert.ok(TRANSLATIONS.mr[key], `Missing Marathi key: ${key}`);
  }
});

test('Status translation returns localized status strings', () => {
  assert.equal(translateProjectStatus('en', 'Work in Progress'), 'Work in Progress');
  assert.equal(translateProjectStatus('hi', 'Work in Progress'), 'कार्य प्रगति पर');
  assert.equal(translateProjectStatus('mr', 'Work in Progress'), 'काम सुरू आहे');
  assert.equal(t('hi', 'approveEstimate'), 'एस्टीमेट स्वीकृत करें');
});
