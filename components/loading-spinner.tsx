'use client'

interface LoadingSpinnerProps {
  message?: string
  className?: string
}

export function LoadingSpinner({ message = 'Loading...', className = '' }: LoadingSpinnerProps) {
  return (
    <>
      <style dangerouslySetInnerHTML={{
        __html: `
          .loading-spinner-3d {
            width: 70.4px;
            height: 70.4px;
            --clr: rgb(247, 197, 159);
            --clr-alpha: rgb(247, 197, 159, 0.1);
            animation: loading-spinner-3d-animation 1.6s infinite ease;
            transform-style: preserve-3d;
          }

          .loading-spinner-3d > div {
            background-color: var(--clr-alpha);
            height: 100%;
            position: absolute;
            width: 100%;
            border: 3.5px solid var(--clr);
          }

          .loading-spinner-3d div:nth-of-type(1) {
            transform: translateZ(-35.2px) rotateY(180deg);
          }

          .loading-spinner-3d div:nth-of-type(2) {
            transform: rotateY(-270deg) translateX(50%);
            transform-origin: top right;
          }

          .loading-spinner-3d div:nth-of-type(3) {
            transform: rotateY(270deg) translateX(-50%);
            transform-origin: center left;
          }

          .loading-spinner-3d div:nth-of-type(4) {
            transform: rotateX(90deg) translateY(-50%);
            transform-origin: top center;
          }

          .loading-spinner-3d div:nth-of-type(5) {
            transform: rotateX(-90deg) translateY(50%);
            transform-origin: bottom center;
          }

          .loading-spinner-3d div:nth-of-type(6) {
            transform: translateZ(35.2px);
          }

          @keyframes loading-spinner-3d-animation {
            0% {
              transform: rotate(45deg) rotateX(-25deg) rotateY(25deg);
            }

            50% {
              transform: rotate(45deg) rotateX(-385deg) rotateY(25deg);
            }

            100% {
              transform: rotate(45deg) rotateX(-385deg) rotateY(385deg);
            }
          }
        `
      }} />
      <div className={`flex flex-col items-center justify-center min-h-[200px] ${className}`}>
        <div className="loading-spinner-3d">
          <div></div>
          <div></div>
          <div></div>
          <div></div>
          <div></div>
          <div></div>
        </div>
        {message && <p className="mt-6 text-gray-600">{message}</p>}
      </div>
    </>
  )
}
