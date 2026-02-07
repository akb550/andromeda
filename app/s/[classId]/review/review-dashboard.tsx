'use client'

import { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Brain, Calendar, TrendingUp, AlertCircle, ArrowRight, Zap, Clock } from 'lucide-react'
import Link from 'next/link'
import { ClassSelector } from '@/app/s/[classId]/dashboard/class-selector'

interface ReviewDashboardProps {
  classId: string
  classes: {
    id: string
    name: string
    subject: string
    period?: string | null
  }[]
  currentClassName: string
  /** Review retention score from getReviewRetentionScore (same as dashboard stat). */
  retentionScore: number | null
}

export function ReviewDashboard({ classId, classes, currentClassName, retentionScore }: ReviewDashboardProps) {
  const [retentionStyle, setRetentionStyle] = useState('balanced')

  // Mock data for recommendations based on retention style
  const recommendations = [
    {
      id: 'skill-1',
      name: 'Linear Equations',
      reason: 'Memory decay detected (80% retention)',
      priority: 'high',
      timeToReview: '15 min',
      mastery: 75,
      classId: classes[0]?.id || classId
    },
    {
      id: 'skill-2',
      name: 'Quadratic Formula',
      reason: 'Frequent mistakes in recent homework',
      priority: 'medium',
      timeToReview: '20 min',
      mastery: 60,
      classId: classes[0]?.id || classId
    },
    {
      id: 'skill-3',
      name: 'Graphing Parabolas',
      reason: 'Core concept for upcoming module',
      priority: 'medium',
      timeToReview: '10 min',
      mastery: 85,
      classId: classes[0]?.id || classId
    }
  ]

  // Mock data for upcoming prep
  const upcomingPrep = [
    {
      id: 'skill-4',
      name: 'Polynomial Division',
      prediction: 'Likely topic for next week',
      relevance: 'High',
      prerequisites: ['Polynomial Multiplication', 'Long Division'],
      classId: classes[0]?.id || classId
    },
    {
      id: 'skill-5',
      name: 'Rational Functions',
      prediction: 'Foundations needed for Chapter 5',
      relevance: 'Medium',
      prerequisites: ['Fraction Operations', 'Factoring'],
      classId: classes[0]?.id || classId
    }
  ]

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold">Review & Retention</h1>
          <p className="mt-2 text-gray-600">
            Personalized dashboard to optimize your long-term memory
          </p>
        </div>
        <div className="flex items-center gap-4">
          <Select value={retentionStyle} onValueChange={setRetentionStyle}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Retention Style" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="balanced">Balanced</SelectItem>
              <SelectItem value="aggressive">Aggressive (Cram)</SelectItem>
              <SelectItem value="long-term">Long-term (Spaced)</SelectItem>
              <SelectItem value="exam-prep">Exam Prep</SelectItem>
            </SelectContent>
          </Select>
          <ClassSelector
            classes={classes}
            currentClassId={classId}
            currentClassName={currentClassName}
            showAllClassesOption={true}
            pageType="review"
          />
        </div>
      </div>

      <div className="grid gap-8 md:grid-cols-3">
        {/* Main Feed */}
        <div className="md:col-span-2 space-y-8">
          {/* AI Insights Header */}
          <div className="rounded-xl bg-indigo-50 p-6 border border-indigo-100">
            <div className="flex items-start gap-4">
              <div className="rounded-full bg-indigo-100 p-2">
                <Brain className="h-6 w-6 text-indigo-600" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-indigo-900">AI Learning Insights</h3>
                <p className="text-indigo-700 mt-1">
                  Based on your <strong>{retentionStyle}</strong> preference, we've optimized your review queue. 
                  Focus on <strong>Linear Equations</strong> today to prevent memory decay.
                </p>
              </div>
            </div>
          </div>

          <Tabs defaultValue="recommended" className="w-full">
            <TabsList className="mb-4">
              <TabsTrigger value="recommended">Recommended</TabsTrigger>
              <TabsTrigger value="weaknesses">Weaknesses</TabsTrigger>
              <TabsTrigger value="history">History</TabsTrigger>
            </TabsList>
            
            <TabsContent value="recommended" className="space-y-4">
              <h3 className="font-semibold text-lg flex items-center gap-2">
                <Zap className="h-5 w-5 text-yellow-500" />
                Priority Review
              </h3>
              {recommendations.map((item) => (
                <Card key={item.id} className="transition-shadow hover:shadow-md">
                  <CardContent className="p-6 flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <h4 className="font-semibold text-lg">{item.name}</h4>
                        <span className={`text-xs px-2 py-0.5 rounded-full ${
                          item.priority === 'high' ? 'bg-red-100 text-red-700' : 
                          'bg-yellow-100 text-yellow-700'
                        }`}>
                          {item.priority === 'high' ? 'Critical' : 'Recommended'}
                        </span>
                      </div>
                      <p className="text-sm text-gray-600 flex items-center gap-2">
                        <AlertCircle className="h-4 w-4" />
                        {item.reason}
                      </p>
                      <div className="flex items-center gap-4 mt-3 text-sm text-gray-500">
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" /> {item.timeToReview}
                        </span>
                        <span>Mastery: {item.mastery}%</span>
                      </div>
                    </div>
                    <Link href={`/s/${item.classId}/skills/${item.id}`}>
                      <Button>
                        View Skill <ArrowRight className="ml-2 h-4 w-4" />
                      </Button>
                    </Link>
                  </CardContent>
                </Card>
              ))}
            </TabsContent>

            <TabsContent value="weaknesses">
              <div className="p-8 text-center text-gray-500 bg-gray-50 rounded-lg border border-dashed">
                Review items where your accuracy is below 70% will appear here.
              </div>
            </TabsContent>
            
            <TabsContent value="history">
              <div className="p-8 text-center text-gray-500 bg-gray-50 rounded-lg border border-dashed">
                Your past review sessions will appear here.
              </div>
            </TabsContent>
          </Tabs>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <TrendingUp className="h-5 w-5 text-green-600" />
                Upcoming Prep
              </CardTitle>
              <CardDescription>
                Predicted topics you'll need soon
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {upcomingPrep.map((item) => (
                <div key={item.id} className="border-b last:border-0 pb-4 last:pb-0">
                  <h4 className="font-medium">{item.name}</h4>
                  <p className="text-xs text-gray-600 mt-1">{item.prediction}</p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {item.prerequisites.map((req, i) => (
                      <span key={i} className="text-[10px] bg-gray-100 px-2 py-1 rounded text-gray-600">
                        Prereq: {req}
                      </span>
                    ))}
                  </div>
                  <Link href={`/s/${item.classId}/skills/${item.id}`} className="block mt-3">
                    <Button variant="outline" size="sm" className="w-full">
                      Prepare Now
                    </Button>
                  </Link>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-indigo-900 to-indigo-800 text-white">
            <CardHeader>
              <CardTitle className="text-lg">Retention Score</CardTitle>
              <CardDescription className="text-indigo-200">
                Overall memory health
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between mb-2">
                <span className="text-3xl font-bold">
                  {retentionScore != null ? `${retentionScore}%` : '—'}
                </span>
                {retentionScore != null && <TrendingUp className="h-8 w-8 text-green-400" />}
              </div>
              <p className="text-sm text-indigo-200">
                {retentionScore != null
                  ? 'Percent of review items not overdue (on track).'
                  : 'No review items yet.'}
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

