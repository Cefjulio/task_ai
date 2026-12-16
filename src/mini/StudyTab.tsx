import React from 'react';
import { StudyHubPage } from '@/pages/StudyHubPage';
import { DailyOrchestrator } from '@/components/daily/DailyOrchestrator';

/**
 * The Study Hub of the full app (Study Roulette and LMS), with today's two picks in the same pop-up:
 * mark them done or snooze, close it, and browse.
 */
export const StudyTab: React.FC = () => (
    <>
        <StudyHubPage />
        <DailyOrchestrator studyOnly />
    </>
);
