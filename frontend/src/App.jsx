import { useEffect, useState } from 'react'
import './App.css'

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:4000';

function OrderForm() {
  const [customerName, setCustomerName] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [note, setNote] = useState('')
  const [items, setItems] = useState([{ name: '', quantity: 1 }])
  const [submitting, setSubmitting] = useState(false)
  const [result, setResult] = useState(null)

  function updateItem(index, field, value) {
    setItems(prev => prev.map((it, i) => i === index ? { ...it, [field]: value } : it))
  }

  function addItem() {
    setItems(prev => [...prev, { name: '', quantity: 1 }])
  }

  function removeItem(index) {
    setItems(prev => prev.filter((_, i) => i !== index))
  }

  async function submit(e) {
    e.preventDefault()
    setSubmitting(true)
    setResult(null)
    try {
      const payload = {
        customerName,
        phone,
        address,
        note,
        items: items.filter(i => i.name && Number(i.quantity) > 0).map(i => ({ name: i.name, quantity: Number(i.quantity) }))
      }
      const res = await fetch(`${API_BASE}/api/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to submit')
      setResult({ type: 'success', message: `Order placed! ID #${data.id}` })
      setCustomerName(''); setPhone(''); setAddress(''); setNote(''); setItems([{ name: '', quantity: 1 }])
    } catch (err) {
      setResult({ type: 'error', message: err.message })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={submit} className="order-form">
      <h2>Order Cakes</h2>
      {result && <div className={`alert ${result.type}`}>{result.message}</div>}
      <label>
        Name
        <input value={customerName} onChange={e => setCustomerName(e.target.value)} required />
      </label>
      <label>
        Phone
        <input value={phone} onChange={e => setPhone(e.target.value)} required />
      </label>
      <label>
        Address
        <input value={address} onChange={e => setAddress(e.target.value)} />
      </label>
      <label>
        Note
        <input value={note} onChange={e => setNote(e.target.value)} />
      </label>
      <div className="items">
        <div className="items-header">
          <span>Item</span>
          <span>Qty</span>
          <span></span>
        </div>
        {items.map((it, idx) => (
          <div key={idx} className="item-row">
            <input placeholder="Cake name" value={it.name} onChange={e => updateItem(idx, 'name', e.target.value)} />
            <input type="number" min={1} value={it.quantity} onChange={e => updateItem(idx, 'quantity', e.target.value)} />
            <button type="button" onClick={() => removeItem(idx)} disabled={items.length === 1}>Remove</button>
          </div>
        ))}
        <button type="button" onClick={addItem}>+ Add Item</button>
      </div>
      <button disabled={submitting} type="submit">{submitting ? 'Submitting...' : 'Place Order'}</button>
    </form>
  )
}

function AdminPanel() {
  const [token, setToken] = useState(() => localStorage.getItem('admin_token') || '')
  const [password, setPassword] = useState('')
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(false)
  const [updatingId, setUpdatingId] = useState(null)
  const [error, setError] = useState('')

  async function login(e) {
    e?.preventDefault()
    setError('')
    try {
      const res = await fetch(`${API_BASE}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password })
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Login failed')
      localStorage.setItem('admin_token', data.token)
      setToken(data.token)
      setPassword('')
      await load(data.token)
    } catch (e) {
      setError(e.message)
    }
  }

  async function load(tok = token) {
    if (!tok) return
    setLoading(true)
    try {
      const res = await fetch(`${API_BASE}/api/orders`, { headers: { Authorization: `Bearer ${tok}` } })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to load orders')
      setOrders(Array.isArray(data) ? data : [])
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { if (token) load(token) }, [token])

  async function updateStatus(id, status) {
    setUpdatingId(id)
    try {
      const res = await fetch(`${API_BASE}/api/orders/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status })
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed')
      setOrders(prev => prev.map(o => o.id === id ? data : o))
    } catch (e) {
      alert(e.message)
    } finally {
      setUpdatingId(null)
    }
  }

  const statuses = ['pending','confirmed','preparing','ready','delivered','cancelled']

  if (!token) {
    return (
      <form className="admin" onSubmit={login}>
        <h2>Admin Login</h2>
        {error && <div className="alert error">{error}</div>}
        <label>
          Password
          <input type="password" value={password} onChange={e => setPassword(e.target.value)} required />
        </label>
        <button type="submit">Login</button>
      </form>
    )
  }

  return (
    <div className="admin">
      <div className="admin-header">
        <h2>Admin Orders</h2>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={() => load()} disabled={loading}>{loading ? 'Loading...' : 'Refresh'}</button>
          <button onClick={() => { localStorage.removeItem('admin_token'); setToken(''); setOrders([]); }}>Logout</button>
        </div>
      </div>
      {error && <div className="alert error">{error}</div>}
      {orders.length === 0 && !loading && <div>No orders yet.</div>}
      {orders.length > 0 && (
        <div className="table-wrap">
          <table className="orders-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Customer</th>
                <th>Phone</th>
                <th>Address</th>
                <th>Items</th>
                <th>Created</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {orders.map(o => (
                <tr key={o.id}>
                  <td>#{o.id}</td>
                  <td>{o.customerName}</td>
                  <td>{o.phone}</td>
                  <td>{o.address}</td>
                  <td>{o.items.map(i => `${i.name} x${i.quantity}`).join(', ')}</td>
                  <td className="small">{new Date(o.createdAt).toLocaleString()}</td>
                  <td>
                    <select value={o.status} onChange={e => updateStatus(o.id, e.target.value)} disabled={updatingId === o.id}>
                      {statuses.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                    {updatingId === o.id && <span className="small"> updating...</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function App() {
  const [tab, setTab] = useState('order')
  return (
    <div className="container">
      <header>
        <h1>Cake Shop</h1>
        <nav>
          <button className={tab==='order'?'active':''} onClick={()=>setTab('order')}>Customer</button>
          <button className={tab==='admin'?'active':''} onClick={()=>setTab('admin')}>Admin</button>
        </nav>
      </header>
      {tab === 'order' ? <OrderForm /> : <AdminPanel />}
    </div>
  )
}

export default App
