// src/pages/UserPage.js
import React, { useState, useContext, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthContext } from '../middleware/AuthContext';
import moment from 'moment';
import 'bootstrap/dist/css/bootstrap.min.css';
import '../css/UserPage.css';
import { motion } from 'framer-motion';
import CompareTimelinesModal from '../components/CompareTimelinesModal';

// === Updated imports for your custom modal & trash icon ===
import DeleteModal from '../components/DeleteModal';
import ProfilePictureModal from '../components/ProfilePictureModal';
import TrashLogo from '../icons/trashlogo'; // Adjust path if needed
import { UserPageError } from '../middleware/SentryErrors';

const UserPage = ({ onDataProcessed }) => {
  const { user } = useContext(AuthContext);
  const [userInfo, setUserInfo] = useState([]);

  // Commented out edit modde code
  //const [isEditing, setIsEditing] = useState(false);
  //const [editedUserInfo, setEditedUserInfo] = useState(null);

  const navigate = useNavigate();

  useEffect(() => {
    if (user) {
      setUserInfo([
        { title: 'Full Name', value: user.fullname || 'NULL' },
        { title: 'Email', value: user.email || 'NULL' }
      ]);
    }
  }, [user]);


  const getDegreeCredits = async (degreeId) => {
    try {
      const response = await fetch(
        `${process.env.REACT_APP_SERVER}/degree/getCredits`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ degreeId }),
        },
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new UserPageError(
          errorData.message || 'Failed to fetch degree credits.',
        );
      }

      const data = await response.json();
      return data;
    } catch (e) {
      console.error('Error fetching degree credits:', e);
    }
  }



  const handleTimelineClick = async (obj) => {
    const transcriptData = [];
    localStorage.setItem('Timeline_Name', JSON.stringify(obj.name));

    const degreeId = obj.degree_id;
    const items = obj.items;

    let creditsRequired = await getDegreeCredits(degreeId);
    if (!creditsRequired) {
      console.error('Failed to fetch degree credits');
      creditsRequired = 120;
    };
    const isExtendedCredit = obj.isExtendedCredit;

    items.forEach((item) => {
      const { season, year, courses } = item;
      transcriptData.push({
        term: `${season} ${year}`,
        courses: courses,
        grade: 'A',
      });
    });

    console.log('isExtendedCredit user page', isExtendedCredit);

    onDataProcessed({
      transcriptData,
      degreeId,
      creditsRequired,
      isExtendedCredit,
    });
    localStorage.setItem('Timeline_Name', obj.name);
    navigate('/timeline_change');
  };

  // add way to get user timelines here
  const [userTimelines, setUserTimelines] = useState([]);


  useEffect(() => {
    if (user?.type === "student") {
      const getTimelines = async () => {
        const user_id = user.id;
        try {
          const response = await fetch(
            `${process.env.REACT_APP_SERVER}/timeline/getAll`,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({ user_id }),
            },
          );

          if (!response.ok) {
            const errorData = await response.json();
            throw new UserPageError(
              errorData.message || 'Failed to fetch user timelines.',
            );
          }

          const data = await response.json();

          if (Array.isArray(data)) {
            // Sort by modified date in descending order
            const sortedTimelines = data.sort(
              (a, b) => new Date(b.last_modified) - new Date(a.last_modified),
            );

            setUserTimelines(sortedTimelines);
          } else {
            setUserTimelines([]);
          }
        } catch (e) {
          console.error('Error updating user info:', e);
        }
      };

      getTimelines();
    }
  }, [user]);

  // modal state
  const [showModal, setShowModal] = useState(false);
  const [timelineToDelete, setTimelineToDelete] = useState(null);

  const handleDeleteClick = (timeline) => {
    setTimelineToDelete(timeline);
    setShowModal(true);
  };

  const handleDelete = async (timeline_id) => {
    try {
      // delete timeline
      const response = await fetch(
        `${process.env.REACT_APP_SERVER}/timeline/delete`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ timeline_id }),
        },
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new UserPageError(
          errorData.message || 'Failed to delete user timeline.',
        );
      }
      // remove from page
      setUserTimelines(userTimelines.filter((obj) => obj.id !== timeline_id));
    } catch (e) {
      console.error('Error deleting user timeline:', e);
    }
  };

  // Redirect to login if no user is found
  useEffect(() => {
    if (!user) {
      navigate('/signin');
    }
  }, [user, navigate]);

  if (!user) {
    return null;
  }

  const initials = (user.fullname || 'User').trim().split(/\s+/)
      .slice(0, 2).map((word) => word[0]).join('').toUpperCase();

  return (
      <motion.div className="user-dashboard"
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }} transition={{ duration: 0.4 }}>
        <div className="ud-shell">
          <header className="ud-welcome">
            <h1>Welcome back, {user.fullname || 'Student'}!</h1>
            <p>Manage your profile and plan your academic journey.</p>
          </header>
          <div className="ud-layout">
            <aside className="ud-card ud-profile">
              <h2>My Profile</h2>
              <div className="ud-identity">
                <ProfilePictureModal key={user.id} initials={initials} />
                <h3>{user.fullname || 'User'}</h3>
                <span className="ud-role">{user.type || 'User'}</span>
              </div>
              <dl className="ud-details">
                {userInfo.map(({ title, value }) => (
                    <div key={title}><dt>{title}</dt><dd>{value}</dd></div>
                ))}
              </dl>
            </aside>
            <section className="ud-main">
              <div className="ud-stats">
                <div className="ud-card ud-stat">
                  <span>Saved timelines</span><strong>{userTimelines.length}</strong>
                </div>
                <div className="ud-card ud-stat">
                  <span>Last activity</span><strong>{userTimelines.length ? moment(userTimelines[0].last_modified).format('MMM DD, YYYY') : 'No activity yet'}</strong>
                </div>
              </div>
              <section className="ud-card ud-timelines">
                <div className="ud-section-header">
                  <div><h2>My Timelines</h2><p>View and manage your academic plans.</p></div>
                  <div className="ud-timeline-actions">
                    <CompareTimelinesModal timelines={userTimelines}/>
                    <Link to="/timeline_initial" className="ud-add">+ New timeline</Link>
                  </div>
                </div>
                {userTimelines.length === 0 ? (
                    <div className="ud-empty"><h3>No timelines yet</h3><p>Create your first academic plan to get
                      started.</p></div>
                ) : (
                    <div className="ud-list">
                      {userTimelines.map((obj) => (
                          <div className="ud-timeline" key={obj.id}>
                            <button type="button" className="ud-open" onClick={() => handleTimelineClick(obj)}>
                        <span className="ud-calendar" aria-hidden="true">
                          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18M7 14h3M14 14h3M7 17h3"/></svg>
                        </span>
                              <span className="ud-timeline-info"><strong>{obj.name}</strong><small>Updated {moment(obj.last_modified).format('MMM DD, YYYY h:mm A')}</small></span>
                              <span className="ud-arrow" aria-hidden="true">›</span>
                            </button>
                            <button type="button" className="ud-delete" aria-label={`Delete ${obj.name}`} onClick={() => handleDeleteClick(obj)}><TrashLogo size={21} /></button>
                          </div>
                      ))}
                    </div>
                )}
              </section>
            </section>
          </div>
          {/* Delete Confirm Modal */}
          <DeleteModal open={showModal} onClose={() => setShowModal(false)}>
            <div className="tw-text-center tw-w-56">
              <TrashLogo size={56} className="tw-mx-auto tw-text-red-500" />
              <div className="tw-mx-auto tw-my-4 tw-w-48">
                <h3 className="tw-text-lg tw-font-black tw-text-gray-800">
                  Confirm Delete
                </h3>
                <p className="tw-text-sm tw-text-gray-500">
                  Are you sure you want to delete "{timelineToDelete?.name}"?
                </p>
              </div>
              <div className="tw-flex tw-gap-4">
                <button
                    className="btn btn-danger tw-w-full"
                    onClick={() => {
                      handleDelete(timelineToDelete?.id);
                      setShowModal(false);
                    }}
                >
                  Delete
                </button>
                <button
                    className="btn btn-light tw-w-full"
                    onClick={() => setShowModal(false)}
                >
                  Cancel
                </button>
              </div>
            </div>
          </DeleteModal>
        </div>
      </motion.div>
  );
};

export default UserPage;