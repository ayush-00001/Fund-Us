"use server"
import Razorpay from "razorpay"
import payment from "@/app/models/payment"
import connectDB from "@/app/db/connectdb"
import User from "@/app/models/user"

// Use the creator's own Razorpay keys if they saved them in the dashboard,
// otherwise fall back to the site-wide keys in .env.local.
const getKeys = (user) => {
    if (user?.razorpayid && user?.razorpaysecret) {
        return { key_id: user.razorpayid, key_secret: user.razorpaysecret }
    }
    return { key_id: process.env.NEXT_PUBLIC_KEY_ID, key_secret: process.env.KEY_SECRET }
}

// amount is in paise (₹1 = 100 paise)
export const initiate = async (amount, to_username, paymentform) => {
    await connectDB()
    amount = Number.parseInt(amount)
    if (!Number.isFinite(amount) || amount < 100) {
        return { error: "Enter an amount of at least ₹1" }
    }
    const name = paymentform?.name?.trim()
    if (!name) {
        return { error: "Please enter your name" }
    }
    const user = await User.findOne({ username: to_username }).lean()
    if (!user) {
        return { error: "Creator not found" }
    }
    const keys = getKeys(user)
    if (!keys.key_id || !keys.key_secret) {
        return { error: "Razorpay keys are not set up yet" }
    }
    const instance = new Razorpay(keys)
    let order
    try {
        order = await instance.orders.create({ amount, currency: "INR" })
    } catch (e) {
        console.error("Razorpay order failed:", e?.error?.description || e.message)
        return { error: "Razorpay rejected the request. Check that the Key ID and Key Secret are correct." }
    }
    await payment.create({
        oid: order.id,
        amount,
        to_user: to_username,
        name,
        message: paymentform?.message?.trim() || "",
    })
    return { id: order.id, amount: order.amount, key_id: keys.key_id }
}

export const fetchuser = async (username) => {
    await connectDB()
    let u = await User.findOne({ username: username })
    if (!u) {
        return { error: "User not found" };
    }
    let user = u.toObject({ flattenObjectIds: true })
    return user
}

// Only completed payments, biggest first
export const fetchpayments = async (username) => {
    await connectDB()
    let p = await payment.find({ to_user: username, done: true }).sort({ amount: -1 }).limit(20).lean()
    return p.map(({ _id, ...rest }) => ({ ...rest, _id: _id.toString() }));
}

export const updateprofile = async (data, oldusername) => {
    await connectDB()
    let ndata = Object.fromEntries(data)
    if (oldusername !== ndata.username) {
        let u = await User.findOne({ username: ndata.username })
        if (u) {
            return { error: "Username already exists" }
        }
        // keep existing payments attached to the renamed creator
        await payment.updateMany({ to_user: oldusername }, { to_user: ndata.username })
    }
    await User.updateOne({ email: ndata.email }, ndata)
}
