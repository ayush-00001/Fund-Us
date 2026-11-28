import { NextResponse } from "next/server";
import { validatePaymentVerification } from "razorpay/dist/utils/razorpay-utils";
import payment from "@/app/models/payment";
import User from "@/app/models/user";
import connectDB from "@/app/db/connectdb";

// Razorpay posts here after checkout; verify the signature, then mark the payment done.
export const POST = async (req) => {
    await connectDB()
    let body = Object.fromEntries(await req.formData())

    let p = await payment.findOne({ oid: body.razorpay_order_id })
    if (!p) {
        return NextResponse.json({ success: false, message: "OrderId Not Found" })
    }

    // Verify with the same secret that created the order
    const user = await User.findOne({ username: p.to_user }).lean()
    const secret = user?.razorpayid && user?.razorpaysecret ? user.razorpaysecret : process.env.KEY_SECRET

    const valid = validatePaymentVerification(
        { order_id: body.razorpay_order_id, payment_id: body.razorpay_payment_id },
        body.razorpay_signature,
        secret
    )
    if (!valid) {
        return NextResponse.json({ success: false, message: "Payment Verification Failed" })
    }

    const updated = await payment.findOneAndUpdate(
        { oid: body.razorpay_order_id },
        { done: true, updatedAt: Date.now() },
        { new: true }
    )
    const base = process.env.NEXT_PUBLIC_URL || new URL(req.url).origin
    // 303 so the browser follows with GET
    return NextResponse.redirect(`${base}/${updated.to_user}?paymentdone=true`, 303)
}
