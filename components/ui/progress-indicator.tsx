import React from 'react'
import { motion } from 'framer-motion'
import { cn } from '@/lib/utils'

interface ProgressIndicatorProps {
  currentStep: number
  totalSteps: number
}

const ProgressIndicator = ({ currentStep, totalSteps = 3 }: ProgressIndicatorProps) => {
    // Generate array of steps based on totalSteps
    const steps = Array.from({ length: totalSteps }, (_, i) => i + 1)

    // Calculate width for the green progress overlay
    // The width increases by 32px (from 24px) for each step after the first
    // Base width: 24px (covers first dot with 8px padding on left/right)
    // Gap: 24px (gap-6) + 8px (dot width) = 32px per step
    const getWidth = (step: number) => {
        // Base width for step 1 is 24px (8px padding left + 8px dot + 8px padding right)
        // For each subsequent step, we add the gap (24px) + dot width (8px) = 32px
        // Previously it was adding 36px which was causing the overextension
        return `${24 + (step - 1) * 32}px`
    }

    return (
        <div className="flex items-center justify-center">
            <div className="flex items-center gap-6 relative">
                {steps.map((dot) => (
                    <div
                        key={dot}
                        className={cn(
                            "w-2 h-2 rounded-full relative z-10",
                            dot <= currentStep ? "bg-white" : "bg-gray-300"
                        )}
                    />
                ))}

                {/* Green progress overlay */}
                <motion.div
                    initial={{ width: '12px', height: "24px", x: 0 }}
                    animate={{
                        width: getWidth(currentStep),
                        x: 0
                    }}
                    className="absolute -left-[8px] -top-[8px] -translate-y-1/2 h-3 bg-green-500 rounded-full"
                    transition={{
                        type: "spring",
                        stiffness: 300,
                        damping: 20,
                        mass: 0.8,
                        bounce: 0.25,
                        duration: 0.6
                    }}
                />
            </div>
        </div>
    )
}

export default ProgressIndicator
