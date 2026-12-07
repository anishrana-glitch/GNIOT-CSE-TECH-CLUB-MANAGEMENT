import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  INITIAL_CERTIFICATES,
  INITIAL_EVENTS,
  INITIAL_GALLERY,
  INITIAL_JOIN_REQUESTS,
  INITIAL_MEMBERS,
  INITIAL_NOTIFICATIONS,
  INITIAL_REGISTRATIONS,
} from '../data/mockData';
import { clubService } from '../services/clubService';

const ClubDataContext = createContext(null);

function createSeedState() {
  return {
    activeStudentId: 'GTC-2026-019',
    events: INITIAL_EVENTS,
    members: INITIAL_MEMBERS,
    registrations: INITIAL_REGISTRATIONS,
    certificates: INITIAL_CERTIFICATES,
    gallery: INITIAL_GALLERY,
    joinRequests: INITIAL_JOIN_REQUESTS,
    notifications: INITIAL_NOTIFICATIONS,
    suggestions: [
      {
        id: 'SUG-1',
        text: 'Docker networking & Kubernetes intro hands-on workshop',
        submittedAt: '3 days ago',
      },
    ],
  };
}

export function ClubDataProvider({ children }) {
  const [data, setData] = useState(() =>
    clubService.loadLocalSnapshot(createSeedState())
  );

  useEffect(() => {
    clubService.saveLocalSnapshot(data);
  }, [data]);

  const currentStudent = useMemo(() => {
    return (
      data.members.find((m) => m.memberId === data.activeStudentId) ||
      data.members[0]
    );
  }, [data.members, data.activeStudentId]);

  const liveEvent = useMemo(() => {
    return data.events.find((e) => e.status === 'live') || data.events[0];
  }, [data.events]);

  const upcomingEvents = useMemo(() => {
    return data.events.filter(
      (e) => e.status === 'upcoming' && !['EVT-02', 'EVT-03'].includes(e.id)
    );
  }, [data.events]);

  const studentRegistrations = useMemo(() => {
    return data.registrations.filter(
      (r) => r.memberId === currentStudent?.memberId
    );
  }, [data.registrations, currentStudent]);

  const studentCertificates = useMemo(() => {
    return data.certificates.filter(
      (c) => c.memberId === currentStudent?.memberId
    );
  }, [data.certificates, currentStudent]);

  const isRegisteredFor = (eventId, memberId = currentStudent?.memberId) => {
    return data.registrations.some(
      (r) => r.eventId === eventId && r.memberId === memberId
    );
  };

  const getRegistration = (eventId, memberId = currentStudent?.memberId) => {
    return data.registrations.find(
      (r) => r.eventId === eventId && r.memberId === memberId
    );
  };

  const toggleEventRegistration = (
    eventId,
    options = { mode: 'Solo', teamMembers: [], portfolioUrl: '' }
  ) => {
    const memberId = currentStudent?.memberId;
    if (!memberId) return false;

    const existing = data.registrations.find(
      (r) => r.eventId === eventId && r.memberId === memberId
    );

    if (existing) {
      setData((prev) => ({
        ...prev,
        registrations: prev.registrations.filter((r) => r.id !== existing.id),
        events: prev.events.map((ev) =>
          ev.id === eventId
            ? { ...ev, registeredCount: Math.max(0, ev.registeredCount - 1) }
            : ev
        ),
      }));
      return false;
    }

    const newReg = {
      id: `REG-${Math.floor(100 + Math.random() * 900)}`,
      memberId,
      eventId,
      mode: options.mode || 'Solo',
      teamMembers: options.teamMembers || [],
      portfolioUrl: options.portfolioUrl || currentStudent.github,
      seat: currentStudent.seat || `L304-${Math.floor(10 + Math.random() * 40)}`,
      checkedIn: false,
      registeredAt: new Date().toISOString().slice(0, 10),
    };

    const eventObj = data.events.find((e) => e.id === eventId);

    setData((prev) => ({
      ...prev,
      registrations: [newReg, ...prev.registrations],
      events: prev.events.map((ev) =>
        ev.id === eventId
          ? { ...ev, registeredCount: ev.registeredCount + 1 }
          : ev
      ),
      notifications: [
        {
          id: `N-${Date.now()}`,
          title: `Confirmed registration for ${eventObj ? eventObj.title : eventId}`,
          time: 'Just now',
          unread: true,
          target: 'pass',
        },
        ...prev.notifications,
      ],
    }));

    return true;
  };

  const registerWithDetails = (eventId, details) => {
    const memberId = currentStudent?.memberId;
    if (!memberId) return;

    const existing = data.registrations.find(
      (r) => r.eventId === eventId && r.memberId === memberId
    );

    const eventObj = data.events.find((e) => e.id === eventId);

    if (existing) {
      setData((prev) => ({
        ...prev,
        registrations: prev.registrations.map((r) =>
          r.id === existing.id
            ? {
                ...r,
                mode: details.mode,
                teamMembers: details.teamMembers,
                portfolioUrl: details.portfolioUrl,
              }
            : r
        ),
      }));
      return;
    }

    const newReg = {
      id: `REG-${Math.floor(100 + Math.random() * 900)}`,
      memberId,
      eventId,
      mode: details.mode,
      teamMembers: details.teamMembers || [],
      portfolioUrl: details.portfolioUrl || currentStudent.github,
      seat: currentStudent.seat,
      checkedIn: false,
      registeredAt: new Date().toISOString().slice(0, 10),
    };

    setData((prev) => ({
      ...prev,
      registrations: [newReg, ...prev.registrations],
      events: prev.events.map((ev) =>
        ev.id === eventId
          ? { ...ev, registeredCount: ev.registeredCount + 1 }
          : ev
      ),
      notifications: [
        {
          id: `N-${Date.now()}`,
          title: `Pass activated for ${eventObj ? eventObj.title : eventId}`,
          time: 'Just now',
          unread: true,
          target: 'pass',
        },
        ...prev.notifications,
      ],
    }));
  };

  const toggleCheckIn = (eventId, memberId = currentStudent?.memberId) => {
    const target = data.registrations.find(
      (r) => r.eventId === eventId && r.memberId === memberId
    );

    if (!target) {
      // Auto-register and check in if they are checking into the live session
      const member = data.members.find((m) => m.memberId === memberId);
      const newReg = {
        id: `REG-${Math.floor(100 + Math.random() * 900)}`,
        memberId,
        eventId,
        mode: 'Solo',
        teamMembers: [],
        portfolioUrl: member?.github || '',
        seat: member?.seat || 'L304-14',
        checkedIn: true,
        registeredAt: new Date().toISOString().slice(0, 10),
      };
      setData((prev) => ({
        ...prev,
        registrations: [newReg, ...prev.registrations],
        members: prev.members.map((m) =>
          m.memberId === memberId
            ? { ...m, attended: m.attended + 1, points: m.points + 50 }
            : m
        ),
      }));
      return true;
    }

    const nextState = !target.checkedIn;
    setData((prev) => ({
      ...prev,
      registrations: prev.registrations.map((r) =>
        r.id === target.id ? { ...r, checkedIn: nextState } : r
      ),
      members: prev.members.map((m) =>
        m.memberId === memberId
          ? {
              ...m,
              attended: Math.max(0, m.attended + (nextState ? 1 : -1)),
              points: Math.max(0, m.points + (nextState ? 50 : -50)),
            }
          : m
      ),
    }));
    return nextState;
  };

  const updateStudentProfile = (updates) => {
    setData((prev) => ({
      ...prev,
      members: prev.members.map((m) =>
        m.memberId === currentStudent.memberId ? { ...m, ...updates } : m
      ),
    }));
  };

  const markAllNotificationsRead = () => {
    setData((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, unread: false })),
    }));
  };

  // Landing Actions
  const submitJoinRequest = (form) => {
    const req = {
      id: `REQ-${Math.floor(100 + Math.random() * 900)}`,
      ...form,
      submittedAt: 'Just now',
      status: 'pending',
    };
    setData((prev) => ({
      ...prev,
      joinRequests: [req, ...prev.joinRequests],
    }));
    return req;
  };

  const submitSuggestion = (text) => {
    setData((prev) => ({
      ...prev,
      suggestions: [
        { id: `SUG-${Date.now()}`, text, submittedAt: 'Just now' },
        ...prev.suggestions,
      ],
    }));
  };

  // Admin Actions
  const createEvent = (eventInput) => {
    const newEvent = {
      id: `EVT-${Math.floor(10 + Math.random() * 89)}`,
      registeredCount: 0,
      schedule: [
        { slot: eventInput.time.split('-')[0]?.trim() || '10:00 AM', item: 'Opening & Setup', done: false },
        { slot: 'Mid-Session', item: 'Hands-on Build & Checkpoints', done: false },
      ],
      ...eventInput,
    };
    setData((prev) => ({
      ...prev,
      events: [newEvent, ...prev.events],
      notifications: [
        {
          id: `N-${Date.now()}`,
          title: `New Event Published: ${newEvent.title}`,
          time: 'Just now',
          unread: true,
          target: newEvent.status === 'live' ? 'current' : 'upcoming',
        },
        ...prev.notifications,
      ],
    }));
    return newEvent;
  };

  const updateEvent = (eventId, updates) => {
    setData((prev) => ({
      ...prev,
      events: prev.events.map((ev) =>
        ev.id === eventId ? { ...ev, ...updates } : ev
      ),
    }));
  };

  const deleteEvent = (eventId) => {
    setData((prev) => ({
      ...prev,
      events: prev.events.filter((ev) => ev.id !== eventId),
      registrations: prev.registrations.filter((r) => r.eventId !== eventId),
    }));
  };

  const handleJoinRequest = (requestId, decision) => {
    const req = data.joinRequests.find((r) => r.id === requestId);
    if (!req) return;

    if (decision === 'approved') {
      const nextNum = 50 + data.members.length;
      const newMember = {
        memberId: `GTC-2026-0${nextNum}`,
        name: req.fullName,
        program: req.branchYear,
        roll: req.rollNumber,
        email: req.email,
        campus: 'GNIOT Greater Noida',
        seat: `L304-${nextNum}`,
        track: req.track,
        github: 'https://github.com/gniot-builder',
        linkedin: '',
        skills: ['Git', 'CSE Core'],
        points: 100,
        attended: 0,
        status: 'Active',
        notifyEvents: true,
        notifyCheckIn: true,
      };
      setData((prev) => ({
        ...prev,
        members: [newMember, ...prev.members],
        joinRequests: prev.joinRequests.map((r) =>
          r.id === requestId ? { ...r, status: 'approved' } : r
        ),
      }));
    } else {
      setData((prev) => ({
        ...prev,
        joinRequests: prev.joinRequests.map((r) =>
          r.id === requestId ? { ...r, status: 'rejected' } : r
        ),
      }));
    }
  };

  const issueCertificate = ({ memberId, title, role, venue, accent }) => {
    const member = data.members.find((m) => m.memberId === memberId);
    if (!member) return null;

    const cert = {
      id: `CERT-2026-${Math.floor(100 + Math.random() * 899)}`,
      memberId: member.memberId,
      studentName: member.name,
      roll: member.roll,
      title,
      role: role || 'Verified Participant',
      date: new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: '2-digit',
        year: 'numeric',
      }),
      venue: venue || 'Block II Lab 304',
      issuer: 'GNIOT CSE Tech Club Technical Board',
      accent: accent || 'orange',
    };

    setData((prev) => ({
      ...prev,
      certificates: [cert, ...prev.certificates],
      members: prev.members.map((m) =>
        m.memberId === memberId ? { ...m, points: m.points + 80 } : m
      ),
      notifications:
        memberId === currentStudent?.memberId
          ? [
              {
                id: `N-${Date.now()}`,
                title: `New certificate issued: ${cert.title}`,
                time: 'Just now',
                unread: true,
                target: 'certificates',
              },
              ...prev.notifications,
            ]
          : prev.notifications,
    }));

    return cert;
  };

  const revokeCertificate = (certId) => {
    setData((prev) => ({
      ...prev,
      certificates: prev.certificates.filter((c) => c.id !== certId),
    }));
  };

  const addGalleryAlbum = (album) => {
    const newAlbum = {
      code: `ARC-${12 + data.gallery.length}`,
      photos: 16,
      highlights: ['CSE Hands-On', 'Live Showcase', 'Campus Archive'],
      frames: [
        { label: 'Opening Session', caption: album.summary },
        { label: 'Builder Demos', caption: 'Students presenting prototypes on stage.' },
      ],
      ...album,
    };
    setData((prev) => ({
      ...prev,
      gallery: [newAlbum, ...prev.gallery],
    }));
    return newAlbum;
  };

  const resetDemoData = () => {
    clubService.clearLocalSnapshot();
    setData(createSeedState());
  };

  return (
    <ClubDataContext.Provider
      value={{
        ...data,
        currentStudent,
        liveEvent,
        upcomingEvents,
        studentRegistrations,
        studentCertificates,
        isRegisteredFor,
        getRegistration,
        toggleEventRegistration,
        registerWithDetails,
        toggleCheckIn,
        updateStudentProfile,
        markAllNotificationsRead,
        submitJoinRequest,
        submitSuggestion,
        createEvent,
        updateEvent,
        deleteEvent,
        handleJoinRequest,
        issueCertificate,
        revokeCertificate,
        addGalleryAlbum,
        resetDemoData,
      }}
    >
      {children}
    </ClubDataContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useClubData() {
  const ctx = useContext(ClubDataContext);
  if (!ctx) throw new Error('useClubData must be used inside ClubDataProvider');
  return ctx;
}
