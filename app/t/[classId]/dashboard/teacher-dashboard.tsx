'use client'

import { useState } from 'react'
import Link from 'next/link'
import { DashboardHeader } from './dashboard-header'
import { StatCard } from './stat-card'
import { StatCardPopup } from './stat-card-popup'
import { ActionCard } from './action-card'
import { ActionModal } from './action-modal'
import {
  AssignmentList,
  type AssignmentRowData,
} from './assignment-list'

// ─── Mock data ─────────────────────────────────────────────────────────────

const MOCK_SELECTED_CLASS = {
  name: 'Algebra I',
  subject: 'Algebra I',
  period: 'Period 1',
}

const MOCK_CLASSES = [
  { id: '1', name: 'Algebra I', subject: 'Algebra I', period: 'Period 1' },
  { id: '2', name: 'Geometry', subject: 'Geometry', period: 'Period 2' },
]

const MOCK_SNAPSHOT_STATS = {
  completionToday: { done: 18, total: 24 },
  stuckCount: 4,
  behindCount: 3,
  finishedEarlyCount: 6,
}

const MOCK_TODAY_STUDENTS = [
  { id: 'u1', name: 'Jake Smith', completed: true },
  { id: 'u2', name: 'Emily Johnson', completed: true },
  { id: 'u3', name: 'Michael Davis', completed: true },
  { id: 'u4', name: 'Sarah Lee', completed: true },
  { id: 'u5', name: 'Daniel Martinez', completed: true },
  { id: 'u6', name: 'Rachel Green', completed: true },
  { id: 'u7', name: 'Chloe Brown', completed: true },
  { id: 'u8', name: 'Ethan Wilson', completed: true },
  { id: 'u9', name: 'Olivia Taylor', completed: true },
  { id: 'u10', name: 'James Anderson', completed: true },
  { id: 'u11', name: 'Sophia Clark', completed: true },
  { id: 'u12', name: 'Benjamin Wright', completed: true },
  { id: 'u13', name: 'Isabella Hall', completed: true },
  { id: 'u14', name: 'Lucas King', completed: true },
  { id: 'u15', name: 'Mia Scott', completed: true },
  { id: 'u16', name: 'Henry Adams', completed: true },
  { id: 'u17', name: 'Ava Nelson', completed: true },
  { id: 'u18', name: 'Alexander Hill', completed: true },
  { id: 'u19', name: 'Charlotte Baker', completed: false },
  { id: 'u20', name: 'Sebastian Carter', completed: false },
  { id: 'u21', name: 'Noah Thompson', completed: false },
  { id: 'u22', name: 'Emma White', completed: false },
  { id: 'u23', name: 'Liam Harris', completed: false },
  { id: 'u24', name: 'Aria Martin', completed: false },
]

const MOCK_STUCK_STUDENTS = [
  { id: 'u19', name: 'Charlotte Baker' },
  { id: 'u20', name: 'Sebastian Carter' },
  { id: 'u21', name: 'Noah Thompson' },
  { id: 'u22', name: 'Emma White' },
]

const MOCK_BEHIND_STUDENTS = [
  { id: 'u19', name: 'Charlotte Baker' },
  { id: 'u20', name: 'Sebastian Carter' },
  { id: 'u21', name: 'Noah Thompson' },
]

const MOCK_AHEAD_STUDENTS = [
  { id: 'u1', name: 'Jake Smith' },
  { id: 'u2', name: 'Emily Johnson' },
  { id: 'u3', name: 'Michael Davis' },
  { id: 'u4', name: 'Sarah Lee' },
  { id: 'u5', name: 'Daniel Martinez' },
  { id: 'u6', name: 'Rachel Green' },
]

const MOCK_ACTIONS = [
  {
    title: 'Common mistake detected',
    description: '12 students made the same error on Question 3.',
    ctaLabel: 'View',
  },
  {
    title: 'Review ready for 8 students',
    description: 'Spaced review set is ready based on struggling skills.',
    ctaLabel: 'Preview',
  },
  {
    title: 'Overdue assignment',
    description: 'Factoring Basics has 3 students who haven\'t started.',
    ctaLabel: 'Open',
  },
  {
    title: 'Grade work from 5 students',
    description: 'Waiting for review on Slope & Intercepts.',
    ctaLabel: 'Grade',
  },
]

// Empty actions for testing empty state: use []

const MOCK_RECENT_ASSIGNMENTS: AssignmentRowData[] = [
  {
    id: 'a1',
    title: 'Linear Equations Quiz',
    status: 'Published',
    completion: '18/24 complete',
    progress: 75,
    classId: '1',
  },
  {
    id: 'a2',
    title: 'Graphing Practice',
    status: 'Published',
    completion: '24/24 complete',
    progress: 100,
    classId: '1',
  },
  {
    id: 'a3',
    title: 'Slope and Intercepts',
    status: 'Locked',
    completion: '0/24 complete',
    progress: 0,
    classId: '1',
  },
]

const MOCK_UPCOMING_ASSIGNMENTS: AssignmentRowData[] = [
  {
    id: 'a4',
    title: 'Quadratic Equations Intro',
    status: 'Draft',
    completion: 'Not assigned',
    progress: 0,
    classId: '1',
  },
  {
    id: 'a5',
    title: 'Factoring Basics',
    status: 'Published',
    completion: '21/24 complete',
    progress: 88,
    classId: '1',
  },
]

// ─── TeacherDashboardPage ──────────────────────────────────────────────────

interface TeacherDashboardPageProps {
  classId: string
}

export function TeacherDashboardPage({ classId }: TeacherDashboardPageProps) {
  const selectedClass = MOCK_SELECTED_CLASS
  const stats = MOCK_SNAPSHOT_STATS
  const actions = MOCK_ACTIONS
  const recentAssignments = MOCK_RECENT_ASSIGNMENTS
  const upcomingAssignments = MOCK_UPCOMING_ASSIGNMENTS

  const [isActionModalOpen, setIsActionModalOpen] = useState(false)
  const [statPopup, setStatPopup] = useState<'today' | 'stuck' | 'behind' | 'ahead' | null>(null)

  const visibleActions = actions.slice(0, 2)
  const remainingActionsCount = Math.max(0, actions.length - 2)

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-stone-50/30">
      <DashboardHeader
        selectedClass={selectedClass}
        classes={MOCK_CLASSES}
        currentClassId={classId}
      />

      <div
        className="flex flex-1 min-h-0 flex-col overflow-hidden"
        style={{
          padding: 'var(--dashboard-padding)',
          gap: 'var(--dashboard-gap)',
        }}
      >
        {/* Section A: Class Snapshot - clickable stat cards */}
        <section className="grid grid-cols-4 gap-2.5 shrink-0">
          <StatCard
            label="Today"
            value={`${stats.completionToday.done}/${stats.completionToday.total}`}
            helperText="finished today's work"
            onClick={() => setStatPopup('today')}
          />
          <StatCard
            label="Behind"
            value={stats.behindCount}
            helperText="past due"
            onClick={() => setStatPopup('behind')}
          />
          <StatCard
            label="Stuck"
            value={stats.stuckCount}
            helperText="need intervention"
            onClick={() => setStatPopup('stuck')}
          />
          <StatCard
            label="Ahead"
            value={stats.finishedEarlyCount}
            helperText="finished early"
            onClick={() => setStatPopup('ahead')}
          />
        </section>

        {/* Section B: Action Required - 1 layer with +N more on right */}
        <section
          className="shrink-0 rounded-xl bg-[#F3F1EE] border border-gray-200 flex flex-col"
          style={{ padding: 'var(--dashboard-padding)' }}
        >
          <h2 className="text-xs font-semibold uppercase tracking-wider text-stone-500 shrink-0" style={{ marginBottom: 'var(--section-gap)' }}>
            Action Required
          </h2>
          {actions.length === 0 ? (
            <div className="rounded-lg border border-stone-200 bg-white px-4 py-4 text-center">
              <p className="text-sm text-stone-500">No action needed today.</p>
            </div>
          ) : (
            <div className="flex gap-2.5">
              <div className="grid flex-1 gap-2.5 sm:grid-cols-2">
                {visibleActions.map((action, i) => (
                  <ActionCard
                    key={i}
                    title={action.title}
                    description={action.description}
                    ctaLabel={action.ctaLabel}
                  />
                ))}
              </div>
              {remainingActionsCount > 0 && (
                <button
                  onClick={() => setIsActionModalOpen(true)}
                  className="shrink-0 flex items-center justify-center rounded-lg border border-stone-200 bg-white px-4 py-3 text-xs font-medium text-stone-700 hover:bg-stone-50 transition-colors"
                >
                  +{remainingActionsCount} more
                </button>
              )}
            </div>
          )}
        </section>

        {/* Section C: Assignments Overview - taller, flex-1 to fill remaining space */}
        <section
          className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden md:flex-row rounded-xl bg-[#F3F1EE] border border-gray-200 min-h-[280px]"
          style={{ padding: 'var(--dashboard-padding)' }}
        >
          <AssignmentList
            title="Recent Assignments"
            assignments={recentAssignments}
            maxHeight="min-h-0 flex-1"
            className="min-w-0"
          />
          <AssignmentList
            title="Upcoming Assignments"
            assignments={upcomingAssignments}
            maxHeight="min-h-0 flex-1"
            className="min-w-0"
          />
        </section>
      </div>

      <ActionModal
        actions={actions}
        open={isActionModalOpen}
        onOpenChange={setIsActionModalOpen}
      />

      {/* Stat card popups */}
      <StatCardPopup
        open={statPopup === 'today'}
        onOpenChange={(open) => !open && setStatPopup(null)}
        title={`${stats.completionToday.done}/${stats.completionToday.total} finished today's work`}
        type="today"
        todayStudents={MOCK_TODAY_STUDENTS}
        classId={classId}
      />
      <StatCardPopup
        open={statPopup === 'stuck'}
        onOpenChange={(open) => !open && setStatPopup(null)}
        title="Stuck: Need intervention"
        type="stuck"
        students={MOCK_STUCK_STUDENTS}
        classId={classId}
      />
      <StatCardPopup
        open={statPopup === 'behind'}
        onOpenChange={(open) => !open && setStatPopup(null)}
        title="Behind: Past due"
        type="behind"
        students={MOCK_BEHIND_STUDENTS}
        classId={classId}
      />
      <StatCardPopup
        open={statPopup === 'ahead'}
        onOpenChange={(open) => !open && setStatPopup(null)}
        title="Ahead: Finished early"
        type="ahead"
        students={MOCK_AHEAD_STUDENTS}
        classId={classId}
      />
    </div>
  )
}
