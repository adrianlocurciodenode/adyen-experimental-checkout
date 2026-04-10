import {
	PaymentElement as StripePaymentElement,
	useElements
} from '@stripe/react-stripe-js';
import { useSearchParams } from 'react-router-dom';
import SyntaxHighlighter from 'react-syntax-highlighter';
import './App.css'
import { useEffect, useState } from 'react';


import { docco } from 'react-syntax-highlighter/dist/esm/styles/hljs';

export function useProcessingParams() {
	const [searchParams, setSearchParams] = useSearchParams();

	const redirectStatus = searchParams.get('redirect_status');
	const setupIntentParam = searchParams.get('setup_intent');
	const setupIntentClientSecret = searchParams.get(
		'setup_intent_client_secret'
	);

	return [
		{
			data: {
				redirectStatus,
				setupIntentParam,
				setupIntentClientSecret
			},
			shouldProcessSetupIntent:
				redirectStatus && setupIntentParam && setupIntentClientSecret
		},
		{
			cleanState() {
				searchParams.delete('redirect_status');
				searchParams.delete('setup_intent');
				searchParams.delete('setup_intent_client_secret');

				setSearchParams(searchParams.toString());
			}
		}
	];
}

export default function PaymentElement({
    stripe
}) {
    const elements = useElements();

    const [
		{
			shouldProcessSetupIntent,
			data: { setupIntentClientSecret }
		},
		{ cleanState }
	] = useProcessingParams();

    const [loadingCodeViewerData, setLoadingCodeViewerData] = useState(false);

    const [titleStatus, setTitleStatus] = useState(false);
    const [codeViewerData, setCodeViewerData] = useState(null);
    const [codeViewerTitle, setCodeViewerTitle] = useState('Code Viewer');


    console.log('setupIntentClientSecret: ', setupIntentClientSecret);

    const onReadyElement = () => {
        console.log('onReadyElement');
    }


    async function handleSubmit(ev) {
        ev.preventDefault();
        if (!stripe || !elements) {
            return;
        }

        const { error: confirmError, setupIntent: setupIntentResponse } =
        await stripe.confirmSetup({
            elements,
            redirect: 'if_required',
            confirmParams: {
                return_url: window.location.href,
                payment_method_data: {
                    billing_details: {
                        email: 'adrian@denode.com',
                        name: 'foo',
                        phone: '',
                        address: {
                            country: 'es',
                            postal_code: '1234',
                            state: '',
                            city: 'avellaneda',
                            line1: 'calle falsa 123',
                            line2: ''
                        }
                    }
                }
            }
        });

        if(confirmError) {
            setTitleStatus('error');
            setCodeViewerData(confirmError)
            setCodeViewerTitle('Confirm setup error')
        } else {
            try{
                setTitleStatus('success');
                const response = await stripe.retrieveSetupIntent(setupIntentResponse.client_secret);
                setCodeViewerTitle('Successful Setup intent object.');
                setCodeViewerData(response?.setupIntent || null);
                setLoadingCodeViewerData(false);
            } catch (error) {
                setLoadingCodeViewerData(false);
                alert(`Failed to show setup intent data\n\nError message: ${error.message}`);
            }
        }
    }

    useEffect(() => {

        const retrieveSetupIntent = async() => {
            try{
                setLoadingCodeViewerData(true);
                const response = await stripe.retrieveSetupIntent(setupIntentClientSecret);
                setCodeViewerTitle('Setup intent object after redirection');
                setTitleStatus('warning');
                setCodeViewerData(response?.setupIntent || null);
                setLoadingCodeViewerData(false);
                cleanState()
            } catch (error) {
                setLoadingCodeViewerData(false);
                alert(`Failed to show setup intent data\n\nError message: ${error.message}`);
            }
        }

        if(setupIntentClientSecret && stripe) {
            retrieveSetupIntent();
        }
    }, [setupIntentClientSecret, stripe]);

    const titleColor = {
        error: '#e54d19',
        success: '#70deaf',
        warning: 'yellow'
    }


  return (
    <div style={{ display: 'flex', width: '100%', alignItems: codeViewerData ? 'initial' : 'center'}}>
        <form onSubmit={handleSubmit} style={{ width: '40%', paddingRight: '20px'}}>
            <StripePaymentElement
                style={{ width: 350 }}
                id="stripe-payment-element"
                options={{
                    fields: {
                        billingDetails: 'never'
                    },
                    terms: {
                        card: 'auto',
                        googlePay: 'auto',
                        applePay: 'auto'
                    }
                }}
                onReady={onReadyElement}
            />
            <button style={{ marginTop: '20px'}}>Submit</button>
        </form>
        <div style={{ width: '60%', paddingLeft: '20px'}}>
            <div style={{ marginBottom: '20px', color: titleColor[titleStatus] || 'initial'}}>
                {codeViewerTitle}
            </div>
            <div style={{ maxHeight: '600px', overflowY: 'auto' }}>
                {
                    loadingCodeViewerData ? 'Loading code viewer data info after redirect...' : (
                        (codeViewerData) ? (
                            <SyntaxHighlighter language="json" style={docco} showLineNumbers  wrapLongLines wrapLines >
                                {JSON.stringify(codeViewerData, null, 2)}
                            </SyntaxHighlighter>
                        ): 'No code viewer data'
                    )
                }
            </div>
        </div>
    </div>
  );
};