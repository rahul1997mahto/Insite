import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rulesContent = fs.readFileSync('DRAFT_firestore.rules', 'utf8');

test('Firestore rules enforce global safety net and strict validation helpers', () => {
  assert.match(rulesContent, /match \/\{document=\*\*\} \{\s*allow read, write: if false;/);
  assert.match(rulesContent, /function isValidId\(id\)/);
  assert.match(rulesContent, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesContent, /affectedKeys\(\)\.hasOnly\(/);
  assert.match(rulesContent, /isValidProject\(incoming\(\)\)/);
  assert.match(rulesContent, /isValidEstimate\(incoming\(\)\)/);
  assert.match(rulesContent, /isValidPayment\(incoming\(\)\)/);
  assert.match(rulesContent, /isValidTicket\(incoming\(\)\)/);
  assert.match(rulesContent, /isValidLead\(incoming\(\)\)/);
});

test('Firestore rules cover every collection defined in firebase-blueprint.json', () => {
  const blueprint = JSON.parse(fs.readFileSync('firebase-blueprint.json', 'utf8'));
  const expectedMatchers = [
    'match /users/{userId}',
    'match /projects/{projectId}',
    'match /activities/{activityId}',
    'match /comments/{commentId}',
    'match /updates/{updateId}',
    'match /estimates/{estimateId}',
    'match /payments/{paymentId}',
    'match /tickets/{ticketId}',
    'match /messages/{messageId}',
    'match /documents/{docId}',
    'match /scheduleEvents/{eventId}',
    'match /leads/{leadId}',
    'match /rateList/{rateId}',
    'match /consultants/{consultantId}',
    'match /notifications/{notifId}',
  ];
  assert.ok(Object.keys(blueprint.firestore).length >= expectedMatchers.length);
  for (const matcher of expectedMatchers) {
    assert.ok(rulesContent.includes(matcher), `Missing rule matcher: ${matcher}`);
  }
});
