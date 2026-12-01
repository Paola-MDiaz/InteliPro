import { useState } from 'react';

export default function LogoInteliPro({ size = 38 }) {
    const [falloImg, setFalloImg] = useState(false);

    if (falloImg) {
        return (
            <span
                aria-hidden="true"
                style={{
                    width: `${size}px`,
                    height: `${size}px`,
                    borderRadius: '10px',
                    background: 'linear-gradient(135deg, #580f30 0%, #72143e 100%)',
                    color: '#ffffff',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 800,
                    fontSize: `${Math.round(size * 0.42)}px`,
                    letterSpacing: '-0.03em',
                    flexShrink: 0,
                }}
            >
                IP
            </span>
        );
    }

    return (
        <img
            src="/logo-intelipro.png"
            alt="InteliPro"
            onError={() => setFalloImg(true)}
            style={{
                width: `${size}px`,
                height: `${size}px`,
                objectFit: 'contain',
                flexShrink: 0,
            }}
        />
    );
}