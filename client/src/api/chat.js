import { request } from '../lib/api';

/**
 * The chat's own paths, in one module like every other surface.
 *
 * Nothing here builds a URL: the screens call these, and the one place that
 * knows the API's shape stays this file.
 */

export function loadConversations() {
  return request('/api/v1/chat/conversations?limit=50').then((data) => data.conversations);
}

export function startConversation({ storeSlug, userId }) {
  const body = {};
  if (storeSlug) body.storeSlug = storeSlug;
  if (userId) body.userId = userId;

  return request('/api/v1/chat/conversations', { method: 'POST', body }).then(
    (data) => data.conversation,
  );
}

export function loadMessages(conversationId, { after, before } = {}) {
  const params = new URLSearchParams();
  if (after) params.set('after', after);
  if (before) params.set('before', before);
  const query = params.toString();

  return request(
    '/api/v1/chat/conversations/' + conversationId + '/messages' + (query ? '?' + query : ''),
  );
}

export function sendMessage(conversationId, body) {
  return request('/api/v1/chat/conversations/' + conversationId + '/messages', {
    method: 'POST',
    body: { body },
  }).then((data) => data.message);
}

export function sendImage(conversationId, image, caption) {
  const body = { image };
  if (caption) body.body = caption;

  return request('/api/v1/chat/conversations/' + conversationId + '/messages', {
    method: 'POST',
    body,
  }).then((data) => data.message);
}

export function deleteChatMessage(conversationId, messageId) {
  return request(
    '/api/v1/chat/conversations/' + conversationId + '/messages/' + messageId,
    { method: 'DELETE' },
  );
}

export function markConversationRead(conversationId) {
  return request('/api/v1/chat/conversations/' + conversationId + '/read', { method: 'POST' });
}

export function loadUnreadTotal() {
  return request('/api/v1/chat/unread-count').then((data) => data.unread);
}

/**
 * A photo goes from the browser straight to Cloudinary, with a signature the
 * API signs for this conversation's folder. The bytes never touch our server,
 * which is the same rule product images follow.
 */
export async function uploadChatImage(conversationId, file) {
  const { upload } = await request(
    '/api/v1/chat/conversations/' + conversationId + '/images/signature',
    { method: 'POST' },
  );

  const form = new FormData();
  for (const [key, value] of Object.entries(upload.fields)) form.append(key, value);
  form.append('file', file);

  const response = await fetch(upload.uploadUrl, { method: 'POST', body: form });
  if (!response.ok) throw new Error('الرفع مش راضي يكمل، جرّب تاني');

  const result = await response.json();

  return {
    publicId: result.public_id,
    url: result.secure_url,
    width: result.width,
    height: result.height,
  };
}
