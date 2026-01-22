'use client'

import { useState, useEffect } from 'react'
import dynamic from 'next/dynamic'
import { Dialog, DialogContent } from './dialog'
import { Button } from './button'
import { Maximize2 } from 'lucide-react'
import '@excalidraw/excalidraw/index.css'

// Dynamically import Excalidraw and MainMenu to avoid SSR issues
const Excalidraw = dynamic(
  async () => (await import('@excalidraw/excalidraw')).Excalidraw,
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-card rounded-lg">
        <div className="text-gray-500 dark:text-gray-400">Loading canvas...</div>
      </div>
    ),
  }
)

const MainMenu = dynamic(
  async () => (await import('@excalidraw/excalidraw')).MainMenu,
  {
    ssr: false,
  }
)

interface DrawingCanvasProps {
  width?: number
  height?: number
  className?: string
  disabled?: boolean
}

export function DrawingCanvas({ 
  width = 800, 
  height = 400, 
  className = '',
  disabled = false 
}: DrawingCanvasProps) {
  const [isExpanded, setIsExpanded] = useState(false)
  const [isMounted, setIsMounted] = useState(false)

  useEffect(() => {
    setIsMounted(true)
  }, [])

  // Hide hamburger menu after Excalidraw renders
  useEffect(() => {
    if (isMounted) {
      const hideMenu = () => {
        // More comprehensive selectors for Excalidraw's menu
        const selectors = [
          'button[aria-label*="menu" i]',
          'button[aria-label*="Menu"]',
          'button[title*="menu" i]',
          'button[title*="Menu"]',
          '.menu-button',
          '[data-testid="main-menu"]',
          '[data-testid*="menu"]',
          '.App-menu__item[aria-label*="menu" i]',
          'button.MainMenu__item',
          '.App-menu button',
          '[class*="MainMenu"]',
          '[class*="main-menu"]',
          'button[class*="Menu"]',
        ]
        
        selectors.forEach((selector) => {
          const elements = document.querySelectorAll(`.excalidraw-wrapper ${selector}`)
          elements.forEach((el) => {
            const htmlEl = el as HTMLElement
            if (htmlEl) {
              // Check if it looks like a menu button (has three lines or hamburger icon)
              const text = htmlEl.textContent?.toLowerCase() || ''
              const ariaLabel = htmlEl.getAttribute('aria-label')?.toLowerCase() || ''
              const title = htmlEl.getAttribute('title')?.toLowerCase() || ''
              
              if (ariaLabel.includes('menu') || title.includes('menu') || 
                  htmlEl.querySelector('svg[class*="hamburger"]') ||
                  htmlEl.querySelector('svg[class*="menu"]')) {
                htmlEl.style.display = 'none'
                htmlEl.style.visibility = 'hidden'
                htmlEl.style.opacity = '0'
                htmlEl.style.width = '0'
                htmlEl.style.height = '0'
                htmlEl.style.padding = '0'
                htmlEl.style.margin = '0'
              }
            }
          })
        })
        
        // Also hide any App-menu containers that might contain the menu
        const menuContainers = document.querySelectorAll('.excalidraw-wrapper .App-menu')
        menuContainers.forEach((container) => {
          const htmlEl = container as HTMLElement
          // Only hide if it contains menu buttons
          const hasMenuButton = htmlEl.querySelector('button[aria-label*="menu" i]') ||
                                htmlEl.querySelector('button[title*="menu" i]')
          if (hasMenuButton) {
            htmlEl.style.display = 'none'
            htmlEl.style.visibility = 'hidden'
          }
        })
      }
      
      hideMenu()
      const timer1 = setTimeout(hideMenu, 100)
      const timer2 = setTimeout(hideMenu, 500)
      const timer3 = setTimeout(hideMenu, 1000)
      const timer4 = setTimeout(hideMenu, 2000)
      
      const observer = new MutationObserver(hideMenu)
      const wrapper = document.querySelector('.excalidraw-wrapper')
      if (wrapper) {
        observer.observe(wrapper, { childList: true, subtree: true, attributes: true })
      }
      
      return () => {
        clearTimeout(timer1)
        clearTimeout(timer2)
        clearTimeout(timer3)
        clearTimeout(timer4)
        observer.disconnect()
      }
    }
  }, [isMounted])

  const renderCanvas = (containerHeight?: number, isExpandedView = false) => {
    const canvasHeight = containerHeight || height

    if (!isMounted) {
      return (
        <div className="flex h-full w-full items-center justify-center bg-card rounded-lg" style={{ height: `${canvasHeight}px`, width: '100%' }}>
          <div className="text-gray-500 dark:text-gray-400">Loading canvas...</div>
        </div>
      )
    }

    return (
      <div 
        className="excalidraw-wrapper rounded-lg"
        style={{ 
          height: `${canvasHeight}px`, 
          width: '100%', 
          position: 'relative',
          minHeight: `${canvasHeight}px`,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <div style={{ flex: 1, minHeight: 0, width: '100%', height: '100%' }}>
          <Excalidraw 
            viewModeEnabled={disabled}
            UIOptions={{
              canvasActions: {
                saveToActiveFile: false,
                loadScene: false,
                export: false,
                toggleTheme: false,
                clearCanvas: false,
                changeViewBackgroundColor: false,
              },
              welcomeScreen: false,
              dockedSidebarBreakpoint: isExpandedView ? 769 : 0, // Always dock sidebar in small view
            }}
            theme="light"
          >
            {/* Empty MainMenu to hide the default hamburger menu */}
            {isMounted && <MainMenu>{null}</MainMenu>}
          </Excalidraw>
        </div>
      </div>
    )
  }

  return (
    <div className={className}>
      {!isExpanded && (
        <>
          <div className="mb-2 flex items-center justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsExpanded(true)}
              disabled={disabled}
            >
              <Maximize2 className="h-4 w-4 mr-1" />
              Expand
            </Button>
          </div>
          
          {renderCanvas(undefined, false)}
        </>
      )}
      
      <Dialog open={isExpanded} onOpenChange={setIsExpanded}>
        <DialogContent className="max-w-[95vw] max-h-[95vh] w-full h-full p-0">
          <div className="h-full w-full">
            {renderCanvas(typeof window !== 'undefined' ? window.innerHeight * 0.9 : 800, true)}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
