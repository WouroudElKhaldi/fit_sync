import type { FollowStatus } from '@fitsync/shared-types';
import React, { useEffect, useState } from 'react';
import type { ViewStyle } from 'react-native';
import { api } from '../lib/api';
import { Button, confirm } from '../ui';

/** Follow, Asked or Following. A private profile has to say yes first. */
const FollowButton: React.FC<{ id: string; name: string; isPublic?: boolean; following: FollowStatus; onChange?: (following: FollowStatus) => void; onProblem?: (message: string) => void; style?: ViewStyle }> = ({ id, name, isPublic, following, onChange, onProblem, style }) => {
  const [status, setStatus] = useState(following);
  useEffect(() => setStatus(following), [following]);
  const press = async () => {
    if (status === 'ACCEPTED' && isPublic === false && !(await confirm(`Stop following ${name}?`, 'This profile is private. You will have to ask again.', 'Unfollow'))) return;
    try {
      const answer = await api<{ following: FollowStatus }>(status ? 'DELETE' : 'POST', `/social/follow/${id}`);
      setStatus(answer.following);
      onChange?.(answer.following);
    } catch (error) {
      onProblem?.((error as Error).message);
    }
  };
  return <Button look={status ? 'plain' : 'primary'} label={status === 'ACCEPTED' ? 'Following' : status === 'PENDING' ? 'Asked' : 'Follow'} onPress={press} style={style} />;
};

export default FollowButton;
