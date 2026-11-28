"use client"
import React, { useState, useEffect } from 'react'
import Script from 'next/script'
import { useSearchParams, useRouter } from 'next/navigation'
import { fetchuser, fetchpayments, initiate } from '@/actions/useraction'

const DEFAULT_COVER = "/group.avif"
const DEFAULT_PROFILE = "/pic.jpg"

const paymentpage = ({ username }) => {
    const [paymentform, setpaymentform] = useState({ name: "", message: "", amount: "" })
    const [currentuser, setcurrentuser] = useState({})
    const [payments, setpayments] = useState([])
    const [error, setError] = useState("")
    const [notice, setNotice] = useState("")
    const [busy, setBusy] = useState(false)
    const searchParams = useSearchParams()
    const router = useRouter()

    useEffect(() => {
        getdata()
    }, [])

    useEffect(() => {
        if (searchParams.get("paymentdone") === "true") {
            setNotice("Thanks! Your payment was successful.")
            router.replace(`/${username}`)
        }
    }, [searchParams])

    const handleChange = (e) => {
        setpaymentform({ ...paymentform, [e.target.name]: e.target.value })
    }

    const getdata = async () => {
        const u = await fetchuser(username)
        if (u && !u.error) setcurrentuser(u)
        const dbpayments = await fetchpayments(username)
        setpayments(dbpayments)
    }

    // amount in paise
    const pay = async (amount) => {
        setError("")
        if (typeof window === "undefined" || !window.Razorpay) {
            setError("Razorpay checkout is still loading. Try again in a moment.")
            return
        }
        setBusy(true)
        const order = await initiate(amount, username, paymentform)
        setBusy(false)
        if (order?.error) {
            setError(order.error)
            return
        }
        const options = {
            key: order.key_id,
            amount: order.amount,
            currency: "INR",
            name: "Get Me a Chai",
            description: `Support @${username}`,
            order_id: order.id,
            callback_url: `${process.env.NEXT_PUBLIC_URL || window.location.origin}/api/razorpay`,
            prefill: { name: paymentform.name },
            notes: { to_user: username },
            theme: { color: "#9333ea" },
        }
        const rzp1 = new window.Razorpay(options)
        rzp1.on("payment.failed", (r) => setError(r?.error?.description || "Payment failed"))
        rzp1.open()
    }

    const customAmount = Math.round(Number.parseFloat(paymentform.amount) * 100)
    const formReady = paymentform.name.trim().length > 0

    return (
        <>
            <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive" />
            <div className='cover w-full relative'>
                <img className='object-cover w-full h-[350px]' src={currentuser.coverpic || DEFAULT_COVER} alt="" />
                <div className='absolute -bottom-20 right-[46%] border-white border-2 rounded-full overflow-hidden'>
                    <img className='rounded-full object-cover w-[150px] h-[150px]' src={currentuser.profilepic || DEFAULT_PROFILE} alt="" />
                </div>
            </div>
            <div className="info flex-col gap-2 flex justify-center items-center my-24">
                <div className='font-bold text-lg'>@{username}</div>
                <div className='text-slate-400'>Let's help {currentuser.name || username} get a chai!</div>
                <div className='text-slate-400'>
                    {payments.length} payments · ₹{(payments.reduce((s, p) => s + p.amount, 0) / 100).toLocaleString("en-IN")} raised
                </div>
                {notice && <div className='mt-4 px-4 py-2 rounded-lg bg-green-700 text-white'>{notice}</div>}
                <div className="payment flex flex-col md:flex-row gap-3 w-[90%] md:w-[80%] mt-11">
                    <div className="supporters md:w-1/2 bg-slate-900 rounded-lg text-white p-6">
                        <h2 className='my-5 text-2xl font-bold'>Supporters</h2>
                        <ul className='mx-5 text-lg'>
                            {payments.length === 0 && <li className='my-4'>No payments yet</li>}
                            {payments.map((p) => (
                                <li key={p._id} className='my-4 flex gap-2 items-center'>
                                    <img width={33} src="/avatar.gif" alt="" />
                                    <span>{p.name} donated <span className='font-bold'>₹{(p.amount / 100).toLocaleString("en-IN")}</span>{p.message ? <> with a message "{p.message}"</> : null}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                    <div className="makepayment md:w-1/2 bg-slate-900 rounded-lg text-white p-6">
                        <h2 className='text-2xl font-bold my-5'>Make Payment</h2>
                        <div className="flex gap-2 flex-col">
                            <input onChange={handleChange} name='name' value={paymentform.name} type="text" className='w-full p-3 rounded-lg bg-slate-800' placeholder='Enter Name' />
                            <input onChange={handleChange} name='message' value={paymentform.message} type="text" className='w-full p-3 rounded-lg bg-slate-800' placeholder='Enter Message' />
                            <input onChange={handleChange} name='amount' value={paymentform.amount} type="number" min="1" className='w-full p-3 rounded-lg bg-slate-800' placeholder='Enter Amount (₹)' />
                            <button disabled={busy || !formReady || !(customAmount >= 100)} onClick={() => pay(customAmount)} type="button" className="text-white bg-gradient-to-r from-cyan-500 to-blue-500 hover:bg-gradient-to-bl disabled:opacity-50 disabled:cursor-not-allowed font-medium rounded-lg text-sm px-5 py-2.5 text-center me-2 mb-2">{busy ? "Please wait..." : "Pay"}</button>
                        </div>
                        <div className='flex gap-2 mt-5'>
                            <button disabled={busy || !formReady} className='bg-slate-800 p-3 rounded-lg disabled:opacity-50' onClick={() => pay(1000)}>Pay ₹10</button>
                            <button disabled={busy || !formReady} className='bg-slate-800 p-3 rounded-lg disabled:opacity-50' onClick={() => pay(2000)}>Pay ₹20</button>
                            <button disabled={busy || !formReady} className='bg-slate-800 p-3 rounded-lg disabled:opacity-50' onClick={() => pay(5000)}>Pay ₹50</button>
                        </div>
                        {!formReady && <p className='text-slate-400 text-xs mt-3'>Enter your name to pay.</p>}
                        {error && <p className='text-red-400 text-sm mt-3'>{error}</p>}
                    </div>
                </div>
            </div>
        </>
    )
}

export default paymentpage
