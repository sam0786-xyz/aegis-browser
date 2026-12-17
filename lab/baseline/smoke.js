function updateEntry() {
  const entry = location.hash === '#second' ? 2 : 1
  document.querySelector('#second').textContent = 'History entry ' + entry
  document.title = 'Aegis baseline · ' + entry
}

let count = 0
document.querySelector('#count').addEventListener('click', () => {
  document.querySelector('output').value = String(++count)
})
window.addEventListener('hashchange', updateEntry)
updateEntry()
document.querySelector('#runtime').textContent = 'JavaScript loaded'
