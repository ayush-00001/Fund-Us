import React, { Suspense } from 'react'
import PaymentPage from '@/components/paymentpage'
const Username = ({ params }) => {
  return (
    <Suspense>
      <PaymentPage username={params.username}/>
    </Suspense>
  )
}

export default Username  
