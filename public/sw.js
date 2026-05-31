self.addEventListener('push', function(event) {
  let data = {}
  try { data = event.data.json() } catch (e) { data = { title: 'Notification', body: 'You have a new message' } }
  const title = data.title || 'Notification'
  const options = { body: data.body || '', icon: '/favicon.ico', data }
  event.waitUntil(self.registration.showNotification(title, options))
})

self.addEventListener('notificationclick', function(event) {
  event.notification.close()
  event.waitUntil(clients.matchAll({ type: 'window' }).then(function(clientList) {
    for (let i = 0; i < clientList.length; i++) {
      const client = clientList[i]
      if (client.url && 'focus' in client) return client.focus()
    }
    if (clients.openWindow) return clients.openWindow('/')
  }))
})
