import { useState } from 'react'
import { cloudReady } from './cloud'
import { spreadsheet } from './share'
import { trainedDays } from './stats'
import { dateKey, exportData, mergeBackup, readBackup, saveFile } from './store'

// Syncing, backups and the spreadsheet.
export default function YourData({ data, setData, lib, cloud }) {
  const [message, setMessage] = useState(''), any = trainedDays(data).length > 0
  const restore = async (e) => {
    const input = e.target, file = input.files[0]
    if (!file) return
    try {
      const backup = readBackup(await file.text())
      setData((d) => mergeBackup(d, backup))
      setMessage('Backup added to your log.')
    } catch {
      setMessage('That file is not a gym backup. Nothing was changed.')
    }
    input.value = ''
  }
  return (
    <>
      {cloudReady && <Account cloud={cloud} />}
      <section className="panel">
        <h2>Your data</h2>
        <p>Everything is kept on this device. A backup keeps it safe if you lose the device or clear your browser.</p>
        <div className="backup">
          {any && <button onClick={() => exportData(data)}>Export backup</button>}
          <label>Restore backup<input type="file" accept=".json,application/json" onChange={restore} /></label>
          {any && <button className="second" onClick={() => saveFile(`workouts-${dateKey(new Date())}.csv`, spreadsheet(data, lib), 'text/csv')}>Save as spreadsheet</button>}
        </div>
        <p role="status">{message}</p>
      </section>
    </>
  )
}

// Signing in with an emailed link, so there is no password to keep.
function Account({ cloud }) {
  const [sent, setSent] = useState('')
  const send = async (e) => {
    e.preventDefault()
    const email = new FormData(e.target).get('email')
    setSent('Sending…')
    try { await cloud.signIn(email); setSent('Check your email and open the link on this device.') } catch { setSent('That did not work. Check the address, or try again in a few minutes.') }
  }
  return (
    <section className="panel account">
      <h2>Phone and computer</h2>
      {cloud.email ? (
        <>
          <p>Signed in as {cloud.email}. <span role="status">{cloud.status}</span></p>
          {cloud.other && (
            <div className="ready">
              <p><b>This device has a log from a different account.</b> Choose what to do with it. Nothing syncs until you do.</p>
              <button className="log" onClick={() => cloud.choose(true)}>Add it to this account</button>
              <button className="plain" onClick={() => { if (confirm('Remove the log on this device and use only the one from this account? This cannot be undone. Export a backup first if you want to keep it.')) cloud.choose(false) }}>Use only this account's log</button>
            </div>
          )}
          <div className="backup"><button onClick={cloud.sync}>Sync now</button><button onClick={cloud.signOut}>Sign out</button></div>
        </>
      ) : (
        <form onSubmit={send}>
          <p>Sign in on both to share one log. Photos are not included.</p>
          <label className="field">Email<input name="email" type="email" autoComplete="email" required /></label>
          <button className="log">Email me a link</button>
          <p role="status">{sent || cloud.status}</p>
        </form>
      )}
    </section>
  )
}
