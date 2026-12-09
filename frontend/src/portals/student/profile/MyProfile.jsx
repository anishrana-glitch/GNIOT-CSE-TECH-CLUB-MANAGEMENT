import { useState } from 'react';
import { Plus, Save, UserCircle, X } from 'lucide-react';
import { useClubData } from '../../../context/ClubDataContext';
import { useToast } from '../../../context/ToastContext';
import { GuestGate } from '../../../components/common/GuestGate';
import { useAuth } from '../../../context/AuthContext';

const TRACKS = [
  'Systems & Web Engineering',
  'Applied AI & Machine Learning',
  'Cybersecurity & Cloud',
  'Embedded & Hardware',
];

export function MyProfile() {
  const { isGuest } = useAuth();
  const { currentStudent, updateStudentProfile } = useClubData();
  const { showToast } = useToast();
  if (isGuest) {
    return (
      <div style={{ padding: 32 }}>
        <GuestGate feature="student profile" />
      </div>
    );
  }

  const [track, setTrack] = useState(currentStudent.track);
  const [github, setGithub] = useState(currentStudent.github || '');
  const [linkedin, setLinkedin] = useState(currentStudent.linkedin || '');
  const [skills, setSkills] = useState(currentStudent.skills || []);
  const [newSkill, setNewSkill] = useState('');
  const [notifyEvents, setNotifyEvents] = useState(currentStudent.notifyEvents);
  const [notifyCheckIn, setNotifyCheckIn] = useState(currentStudent.notifyCheckIn);

  const addSkill = () => {
    const clean = newSkill.trim();
    if (!clean || skills.includes(clean)) return;
    setSkills((prev) => [...prev, clean]);
    setNewSkill('');
  };

  const removeSkill = (sk) => {
    setSkills((prev) => prev.filter((item) => item !== sk));
  };

  const handleSave = (e) => {
    e.preventDefault();
    updateStudentProfile({
      track,
      github,
      linkedin,
      skills,
      notifyEvents,
      notifyCheckIn,
    });
    showToast('Profile preferences and skills saved!');
  };

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b" style={{ borderColor: 'var(--border)' }}>
        <div className="font-mono text-xs uppercase tracking-widest" style={{ color: 'var(--cyan)' }}>
          Member Account
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">My Profile</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Identity Summary Card */}
        <aside className="lg:col-span-4 vibrant-card p-6 space-y-5">
          <div className="flex items-center gap-4">
            <div
              className="w-16 h-16 rounded-2xl flex items-center justify-center font-display font-bold text-xl text-white shrink-0"
              style={{
                background: 'linear-gradient(135deg, var(--orange), var(--violet))',
                boxShadow: 'var(--glow-orange)',
              }}
            >
              {currentStudent.name.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <h2 className="font-display text-lg font-bold">{currentStudent.name}</h2>
              <div className="text-xs" style={{ color: 'var(--text-mute)' }}>
                {currentStudent.program}
              </div>
              <div className="font-mono text-xs font-semibold mt-1" style={{ color: 'var(--cyan)' }}>
                {currentStudent.memberId}
              </div>
            </div>
          </div>

          <div className="space-y-2.5 pt-4 border-t text-xs" style={{ borderColor: 'var(--border)' }}>
            <div className="flex justify-between">
              <span style={{ color: 'var(--text-mute)' }}>Roll Number</span>
              <span className="font-mono">{currentStudent.roll}</span>
            </div>
            <div className="flex justify-between">
              <span style={{ color: 'var(--text-mute)' }}>Assigned Seat</span>
              <span className="font-mono font-bold" style={{ color: 'var(--gold)' }}>
                {currentStudent.seat}
              </span>
            </div>
            <div className="flex justify-between">
              <span style={{ color: 'var(--text-mute)' }}>Campus</span>
              <span>{currentStudent.campus}</span>
            </div>
            <div className="flex justify-between">
              <span style={{ color: 'var(--text-mute)' }}>Club Points</span>
              <span className="font-mono font-bold" style={{ color: 'var(--emerald)' }}>
                {currentStudent.points} XP
              </span>
            </div>
          </div>
        </aside>

        {/* Preferences Form */}
        <form onSubmit={handleSave} className="lg:col-span-8 vibrant-card p-6 space-y-5">
          <div className="flex items-center gap-2 pb-3 border-b" style={{ borderColor: 'var(--border)' }}>
            <UserCircle className="w-4 h-4" style={{ color: 'var(--orange)' }} />
            <span className="font-display font-bold text-sm">Academic &amp; Technical Settings</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-track" className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-mute)' }}>
                Primary Club Track
              </label>
              <select
                id="prof-track"
                value={track}
                onChange={(e) => setTrack(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border text-sm"
                style={{
                  background: 'var(--bg)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text)',
                }}
              >
                {TRACKS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="prof-github" className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-mute)' }}>
                GitHub URL
              </label>
              <input
                id="prof-github"
                type="url"
                value={github}
                onChange={(e) => setGithub(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border text-sm"
                style={{
                  background: 'var(--bg)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text)',
                }}
              />
            </div>
          </div>

          <div>
            <label htmlFor="prof-linkedin" className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-mute)' }}>
              LinkedIn Profile URL
            </label>
            <input
              id="prof-linkedin"
              type="url"
              value={linkedin}
              onChange={(e) => setLinkedin(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border text-sm"
              style={{
                background: 'var(--bg)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text)',
              }}
            />
          </div>

          {/* Interactive Skill Tags */}
          <div className="space-y-2.5">
            <div className="text-xs font-medium" style={{ color: 'var(--text-mute)' }}>
              Technical Stack Tags
            </div>
            <div className="flex flex-wrap gap-2">
              {skills.map((sk) => (
                <span
                  key={sk}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold"
                  style={{
                    background: 'var(--cyan-soft)',
                    color: 'var(--cyan)',
                    border: '1px solid color-mix(in srgb, var(--cyan) 28%, transparent)',
                  }}
                >
                  <span>{sk}</span>
                  <button
                    type="button"
                    onClick={() => removeSkill(sk)}
                    aria-label={`Remove ${sk}`}
                    className="hover:opacity-75"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-2 max-w-sm">
              <input
                type="text"
                value={newSkill}
                onChange={(e) => setNewSkill(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addSkill();
                  }
                }}
                placeholder="Add skill (e.g. TypeScript, Rust)"
                className="flex-1 px-3 py-2 rounded-xl border text-xs"
                style={{
                  background: 'var(--bg)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text)',
                }}
              />
              <button
                type="button"
                onClick={addSkill}
                className="btn-ghost px-3 py-2 text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </div>
          </div>

          {/* Notification Switches */}
          <div className="pt-4 border-t space-y-3" style={{ borderColor: 'var(--border)' }}>
            <div className="text-xs font-medium" style={{ color: 'var(--text-mute)' }}>
              Notification Preferences
            </div>
            <label className="flex items-center gap-3 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={notifyEvents}
                onChange={(e) => setNotifyEvents(e.target.checked)}
                className="w-4 h-4 accent-[var(--orange)]"
              />
              <span>Upcoming workshop &amp; hackathon announcements</span>
            </label>
            <label className="flex items-center gap-3 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={notifyCheckIn}
                onChange={(e) => setNotifyCheckIn(e.target.checked)}
                className="w-4 h-4 accent-[var(--orange)]"
              />
              <span>Room check-in &amp; seat assignment alerts</span>
            </label>
          </div>

          <button type="submit" className="btn-vibrant shimmer-surface px-6 py-2.5 text-xs">
            <Save className="w-4 h-4" />
            <span>Save Changes</span>
          </button>
        </form>
      </div>
    </div>
  );
}
