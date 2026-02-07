'use client'

import { useEffect, useRef } from 'react'

interface LoadingPageProps {
  message?: string
}

export function LoadingPage({ message = 'Loading...' }: LoadingPageProps) {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const main = containerRef.current?.closest('main')
    if (main) {
      const previous = main.style.overflow
      main.style.overflow = 'hidden'
      return () => {
        main.style.overflow = previous
      }
    }
  }, [])

  return (
    <>
      <style dangerouslySetInnerHTML={{
        __html: `
          .page-loading-spinner {
            width: 70.4px;
            height: 70.4px;
            --clr: rgb(247, 197, 159);
            --clr-alpha: rgb(247, 197, 159, 0.1);
            animation: page-loading-spinner-animation 1.6s infinite ease;
            transform-style: preserve-3d;
          }
          .page-loading-spinner > div {
            background-color: var(--clr-alpha);
            height: 100%;
            position: absolute;
            width: 100%;
            border: 3.5px solid var(--clr);
          }
          .page-loading-spinner div:nth-of-type(1) { transform: translateZ(-35.2px) rotateY(180deg); }
          .page-loading-spinner div:nth-of-type(2) { transform: rotateY(-270deg) translateX(50%); transform-origin: top right; }
          .page-loading-spinner div:nth-of-type(3) { transform: rotateY(270deg) translateX(-50%); transform-origin: center left; }
          .page-loading-spinner div:nth-of-type(4) { transform: rotateX(90deg) translateY(-50%); transform-origin: top center; }
          .page-loading-spinner div:nth-of-type(5) { transform: rotateX(-90deg) translateY(50%); transform-origin: bottom center; }
          .page-loading-spinner div:nth-of-type(6) { transform: translateZ(35.2px); }
          @keyframes page-loading-spinner-animation {
            0% { transform: rotate(45deg) rotateX(-25deg) rotateY(25deg); }
            50% { transform: rotate(45deg) rotateX(-385deg) rotateY(25deg); }
            100% { transform: rotate(45deg) rotateX(-385deg) rotateY(385deg); }
          }
        `
      }} />
      <div
        ref={containerRef}
        className="w-full min-w-0 flex-1 flex flex-col overflow-hidden min-h-0 py-8"
        style={{ paddingLeft: 'var(--dashboard-margin, 1rem)', paddingRight: 'var(--dashboard-margin, 1rem)' }}
      >
        <div className="rounded-lg border bg-card p-8 w-full flex-1 min-h-0 flex flex-col items-center justify-center">
          <div className="page-loading-spinner">
            <div></div><div></div><div></div><div></div><div></div><div></div>
          </div>
          <p className="mt-8 text-gray-600">{message}</p>
        </div>
      </div>
    </>
  )
}
