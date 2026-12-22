import { useEffect, useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Button,
  CircularProgress,
  Box,
  Typography,
  Avatar,
  List,
  ListItemButton,
  ListItemAvatar,
  ListItemText,
  Chip,
} from '@mui/material';
import { MagnifyingGlass } from '@phosphor-icons/react';
import axios from '../../config/axios';
import { toast, notifyError } from '../../utils/notify';

export interface PersonBioResult {
  tmdbId: number;
  name: string;
  originalName: string;
  profileUrl: string | null;
  birthday: string | null;
  placeOfBirth: string;
  department: string;
  biography: string;
  generated: boolean;
  warning: string | null;
}

interface Candidate {
  tmdbId: number;
  name: string;
  originalName: string;
  knownForDepartment: string;
  popularity: number;
  profileUrl: string | null;
  knownForTitles: string[];
}

interface Props {
  open: boolean;
  initialName: string;
  onClose: () => void;
  onSelect: (person: PersonBioResult) => void;
}

const DEPARTMENT_FA: Record<string, string> = {
  Acting: 'بازیگر',
  Directing: 'کارگردان',
  Writing: 'نویسنده',
  Production: 'تهیه‌کننده',
  Editing: 'تدوین‌گر',
  Camera: 'فیلم‌بردار',
  Sound: 'صداگذار',
  Art: 'طراح صحنه',
  'Costume & Make-Up': 'گریم و لباس',
  'Visual Effects': 'جلوه‌های ویژه',
  Lighting: 'نورپرداز',
  Crew: 'عوامل',
};

/**
 * Search TMDB people by name, let the admin pick among homonyms,
 * then fetch the Persian biography + photo for form review.
 */
const PersonBioSearchDialog = ({
  open,
  initialName,
  onClose,
  onSelect,
}: Props) => {
  const [query, setQuery] = useState(initialName);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [searching, setSearching] = useState(false);
  const [loadingId, setLoadingId] = useState<number | null>(null);
  const [searched, setSearched] = useState(false);

  const runSearch = async (q: string) => {
    if (q.trim().length < 2) {
      toast.error('اول نام شخص را وارد کنید');
      return;
    }
    setSearching(true);
    setSearched(false);
    try {
      const res = await axios.get('/admin/person-search', {
        params: { q: q.trim() },
      });
      setCandidates(res.data.data.candidates || []);
      setSearched(true);
    } catch (error) {
      notifyError(error, 'خطا در جستجوی شخص');
    } finally {
      setSearching(false);
    }
  };

  useEffect(() => {
    if (open) {
      setQuery(initialName);
      setCandidates([]);
      setSearched(false);
      if (initialName.trim().length >= 2) runSearch(initialName);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialName]);

  const pick = async (candidate: Candidate) => {
    setLoadingId(candidate.tmdbId);
    try {
      const res = await axios.post('/admin/person-bio', {
        tmdbId: candidate.tmdbId,
      });
      onSelect(res.data.data as PersonBioResult);
      onClose();
    } catch (error) {
      notifyError(error, 'خطا در دریافت بیوگرافی');
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth='sm' fullWidth>
      <DialogTitle>جستجوی بیوگرافی و عکس</DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'flex', gap: 1, mb: 2 }}>
          <TextField
            fullWidth
            size='small'
            label='نام شخص (فارسی یا انگلیسی)'
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                runSearch(query);
              }
            }}
          />
          <Button
            variant='contained'
            startIcon={<MagnifyingGlass weight='bold' />}
            onClick={() => runSearch(query)}
            disabled={searching}
          >
            {searching ? <CircularProgress size={20} /> : 'جستجو'}
          </Button>
        </Box>

        {searching && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
            <CircularProgress />
          </Box>
        )}

        {!searching && searched && candidates.length === 0 && (
          <Typography color='text.secondary' sx={{ py: 2 }}>
            کسی با این نام پیدا نشد. نام انگلیسی را امتحان کنید.
          </Typography>
        )}

        {!searching && candidates.length > 0 && (
          <>
            <Typography variant='body2' color='text.secondary' sx={{ mb: 1 }}>
              شخص درست را انتخاب کنید تا بیوگرافی و عکسش در فرم قرار گیرد:
            </Typography>
            <List disablePadding>
              {candidates.map((c) => (
                <ListItemButton
                  key={c.tmdbId}
                  onClick={() => pick(c)}
                  disabled={loadingId !== null}
                  sx={{ borderRadius: 2 }}
                >
                  <ListItemAvatar>
                    <Avatar
                      src={c.profileUrl || undefined}
                      alt={c.name}
                      sx={{ width: 52, height: 52 }}
                    >
                      {c.name.charAt(0)}
                    </Avatar>
                  </ListItemAvatar>
                  <ListItemText
                    primary={
                      <Box
                        sx={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 1,
                          flexWrap: 'wrap',
                        }}
                      >
                        <span>{c.name}</span>
                        {c.knownForDepartment && (
                          <Chip
                            size='small'
                            label={
                              DEPARTMENT_FA[c.knownForDepartment] ||
                              c.knownForDepartment
                            }
                          />
                        )}
                      </Box>
                    }
                    secondary={c.knownForTitles.join('، ')}
                  />
                  {loadingId === c.tmdbId && <CircularProgress size={22} />}
                </ListItemButton>
              ))}
            </List>
          </>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} color='inherit'>
          انصراف
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default PersonBioSearchDialog;
