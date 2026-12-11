import React, { useState, useEffect } from 'react';
import {
  Box,
  Button,
  Grid,
  IconButton,
  TextField,
  Typography,
  Paper,
  Autocomplete,
  Avatar,
  CircularProgress,
} from '@mui/material';
import {
  Delete as DeleteIcon,
  Add as AddIcon,
  DragIndicator as DragIcon,
} from '@mui/icons-material';
import {
  DragDropContext,
  Droppable,
  Draggable,
  type DropResult,
} from '@hello-pangea/dnd';
import axios from '../../config/axios';
import CreateActorModal from '../shared/CreateActorModal';

interface Person {
  _id: string;
  name: string;
  original_name?: string;
  profile_path?: string;
}

interface CastMember {
  person: Person | string;
  character: string;
  order: number;
}

interface CrewMember {
  person: Person | string;
  credit_id?: string;
  job?: string;
}

interface SeriesCastCrewManagerProps {
  cast: CastMember[];
  crew: CrewMember[];
  onCastChange: (newCast: CastMember[]) => void;
  onCrewChange: (newCrew: CrewMember[]) => void;
}

const SeriesCastCrewManager: React.FC<SeriesCastCrewManagerProps> = ({
  cast,
  crew,
  onCastChange,
  onCrewChange,
}) => {
  // Search State
  const [personOptions, setPersonOptions] = useState<Person[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Modal State
  const [createActorOpen, setCreateActorOpen] = useState(false);

  // Local Edit State
  const [castForm, setCastForm] = useState<{
    person: Person | null;
    character: string;
  }>({
    person: null,
    character: '',
  });
  const [crewForm, setCrewForm] = useState<{
    person: Person | null;
    credit_id: string;
  }>({
    person: null,
    credit_id: '',
  });

  // Debounced Search
  useEffect(() => {
    const handler = setTimeout(() => {
      if (searchQuery.length > 1) {
        setSearching(true);
        axios
          .get(`/persons?search=${searchQuery}`)
          .then((res) => {
            setPersonOptions(res.data.data);
          })
          .catch((err) => console.error(err))
          .finally(() => setSearching(false));
      }
    }, 500);

    return () => clearTimeout(handler);
  }, [searchQuery]);

  const handleAddCast = () => {
    if (!castForm.person) return;
    const newMember: CastMember = {
      person: castForm.person,
      character: castForm.character,
      order: cast.length, // Initial order at the end
    };
    onCastChange([...cast, newMember]);
    setCastForm({ person: null, character: '' });
  };

  const handleRemoveCast = (index: number) => {
    const newCast = [...cast];
    newCast.splice(index, 1);
    // Re-assign order based on new index to keep it clean (optional but good)
    const reorderedCast = newCast.map((item, idx) => ({ ...item, order: idx }));
    onCastChange(reorderedCast);
  };

  const handleAddCrew = () => {
    if (!crewForm.person) return;
    const newMember: CrewMember = {
      person: crewForm.person,
      credit_id: crewForm.credit_id || Math.random().toString(36).substring(7),
    };
    onCrewChange([...crew, newMember]);
    setCrewForm({ person: null, credit_id: '' });
  };

  const handleRemoveCrew = (index: number) => {
    const newCrew = [...crew];
    newCrew.splice(index, 1);
    onCrewChange(newCrew);
  };

  const onDragEnd = (result: DropResult) => {
    if (!result.destination) return;

    const { source, destination } = result;

    if (
      source.droppableId === 'cast-list' &&
      destination.droppableId === 'cast-list'
    ) {
      const items = Array.from(cast);
      const [reorderedItem] = items.splice(source.index, 1);
      items.splice(destination.index, 0, reorderedItem);

      // Update 'order' property for all items
      const updatedItems = items.map((item, index) => ({
        ...item,
        order: index,
      }));

      onCastChange(updatedItems);
    } else if (
      source.droppableId === 'crew-list' &&
      destination.droppableId === 'crew-list'
    ) {
      const items = Array.from(crew);
      const [reorderedItem] = items.splice(source.index, 1);
      items.splice(destination.index, 0, reorderedItem);
      onCrewChange(items);
    }
  };

  return (
    <Box>
      <Box sx={{ mb: 4, display: 'flex', justifyContent: 'flex-end' }}>
        <Button
          variant='outlined'
          startIcon={<AddIcon />}
          onClick={() => setCreateActorOpen(true)}
        >
          ایجاد شخص جدید
        </Button>
      </Box>

      <DragDropContext onDragEnd={onDragEnd}>
        <Grid container spacing={4}>
          {/* CAST SECTION */}
          <Grid size={{ xs: 12, md: 6 }}>
            <Paper sx={{ p: 2 }}>
              <Typography variant='h6' gutterBottom>
                بازیگران (Cast)
              </Typography>

              {/* Add Form */}
              <Box
                sx={{ mb: 2, p: 2, border: '1px dashed grey', borderRadius: 1 }}
              >
                <Typography variant='subtitle2' gutterBottom>
                  افزودن بازیگر
                </Typography>
                <Autocomplete
                  options={personOptions}
                  getOptionLabel={(option) => option.name || 'Unknown'}
                  loading={searching}
                  fullWidth
                  onInputChange={(_, value) => setSearchQuery(value)}
                  value={castForm.person}
                  onChange={(_, newValue) =>
                    setCastForm({ ...castForm, person: newValue })
                  }
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      label='جستجوی نام بازیگر'
                      size='small'
                      fullWidth
                      InputProps={{
                        ...params.InputProps,
                        endAdornment: (
                          <>
                            {searching ? (
                              <CircularProgress color='inherit' size={20} />
                            ) : null}
                            {params.InputProps.endAdornment}
                          </>
                        ),
                      }}
                    />
                  )}
                  renderOption={(props, option) => (
                    <li {...props}>
                      <Box display='flex' alignItems='center' gap={1}>
                        <Avatar
                          src={
                            option.profile_path?.startsWith('http')
                              ? option.profile_path
                              : `https://image.tmdb.org/t/p/w92${option.profile_path}`
                          }
                          sx={{ width: 24, height: 24 }}
                        >
                          {option.name?.[0]}
                        </Avatar>
                        <Typography variant='body2'>
                          {option.name}{' '}
                          <span style={{ opacity: 0.7, fontSize: '0.8em' }}>
                            ({option.original_name})
                          </span>
                        </Typography>
                      </Box>
                    </li>
                  )}
                />
                <TextField
                  label='نقش (Character)'
                  size='small'
                  fullWidth
                  sx={{ mt: 1 }}
                  value={castForm.character}
                  onChange={(e) =>
                    setCastForm({ ...castForm, character: e.target.value })
                  }
                />
                <Button
                  variant='contained'
                  fullWidth
                  sx={{ mt: 1 }}
                  onClick={handleAddCast}
                  disabled={!castForm.person}
                >
                  افزودن
                </Button>
              </Box>

              {/* List */}
              <Droppable droppableId='cast-list'>
                {(provided) => (
                  <Box
                    {...provided.droppableProps}
                    ref={provided.innerRef}
                    sx={{ maxHeight: 600, overflowY: 'auto' }}
                  >
                    {cast.map((item, index) => {
                      const p =
                        typeof item.person === 'object'
                          ? item.person
                          : ({ name: 'Unknown', _id: item.person } as Person);
                      return (
                        <Draggable
                          key={p._id || `cast-${index}`}
                          draggableId={`cast-${p._id || index}`}
                          index={index}
                        >
                          {(provided) => (
                            <Box
                              ref={provided.innerRef}
                              {...provided.draggableProps}
                              sx={{
                                display: 'flex',
                                alignItems: 'center',
                                mb: 1,
                                p: 1,
                                bgcolor: 'background.default',
                                borderRadius: 1,
                                ...provided.draggableProps.style,
                              }}
                            >
                              <Box
                                {...provided.dragHandleProps}
                                sx={{
                                  mr: 1,
                                  display: 'flex',
                                  alignItems: 'center',
                                  cursor: 'grab',
                                }}
                              >
                                <DragIcon color='action' />
                              </Box>
                              <Avatar
                                src={
                                  p.profile_path?.startsWith('http')
                                    ? p.profile_path
                                    : `https://image.tmdb.org/t/p/w92${p.profile_path}`
                                }
                                sx={{ mr: 1 }}
                              />
                              <Box sx={{ flexGrow: 1 }}>
                                <Typography variant='body2' fontWeight='bold'>
                                  {p.name || (p as any)._id}
                                </Typography>
                                <Typography
                                  variant='caption'
                                  color='text.secondary'
                                >
                                  نقش: {item.character}
                                </Typography>
                              </Box>
                              <IconButton
                                size='small'
                                color='error'
                                onClick={() => handleRemoveCast(index)}
                              >
                                <DeleteIcon fontSize='small' />
                              </IconButton>
                            </Box>
                          )}
                        </Draggable>
                      );
                    })}
                    {provided.placeholder}
                  </Box>
                )}
              </Droppable>
            </Paper>
          </Grid>

          {/* CREW SECTION (Created By) */}
          <Grid size={{ xs: 12, md: 6 }}>
            <Paper sx={{ p: 2 }}>
              <Typography variant='h6' gutterBottom>
                عوامل / سازندگان (Creators)
              </Typography>

              {/* Add Form */}
              <Box
                sx={{ mb: 2, p: 2, border: '1px dashed grey', borderRadius: 1 }}
              >
                <Typography variant='subtitle2' gutterBottom>
                  افزودن سازنده
                </Typography>
                <Autocomplete
                  options={personOptions}
                  getOptionLabel={(option) => option.name || 'Unknown'}
                  loading={searching}
                  fullWidth
                  onInputChange={(_, value) => setSearchQuery(value)}
                  value={crewForm.person}
                  onChange={(_, newValue) =>
                    setCrewForm({ ...crewForm, person: newValue })
                  }
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      label='جستجوی نام شخص'
                      size='small'
                      fullWidth
                      InputProps={{
                        ...params.InputProps,
                        endAdornment: (
                          <>
                            {searching ? (
                              <CircularProgress color='inherit' size={20} />
                            ) : null}
                            {params.InputProps.endAdornment}
                          </>
                        ),
                      }}
                    />
                  )}
                  renderOption={(props, option) => (
                    <li {...props}>
                      <Box display='flex' alignItems='center' gap={1}>
                        <Avatar
                          src={
                            option.profile_path?.startsWith('http')
                              ? option.profile_path
                              : `https://image.tmdb.org/t/p/w92${option.profile_path}`
                          }
                          sx={{ width: 24, height: 24 }}
                        >
                          {option.name?.[0]}
                        </Avatar>
                        <Typography variant='body2'>
                          {option.name}{' '}
                          <span style={{ opacity: 0.7, fontSize: '0.8em' }}>
                            ({option.original_name})
                          </span>
                        </Typography>
                      </Box>
                    </li>
                  )}
                />
                <Button
                  variant='contained'
                  fullWidth
                  sx={{ mt: 1 }}
                  onClick={handleAddCrew}
                  disabled={!crewForm.person}
                >
                  افزودن
                </Button>
              </Box>

              {/* List */}
              <Droppable droppableId='crew-list'>
                {(provided) => (
                  <Box
                    {...provided.droppableProps}
                    ref={provided.innerRef}
                    sx={{ maxHeight: 600, overflowY: 'auto' }}
                  >
                    {crew.map((item, index) => {
                      const p =
                        typeof item.person === 'object'
                          ? item.person
                          : ({ name: 'Unknown', _id: item.person } as Person);
                      return (
                        <Draggable
                          key={p._id || `crew-${index}`}
                          draggableId={`crew-${p._id || index}`}
                          index={index}
                        >
                          {(provided) => (
                            <Box
                              ref={provided.innerRef}
                              {...provided.draggableProps}
                              sx={{
                                display: 'flex',
                                alignItems: 'center',
                                mb: 1,
                                p: 1,
                                bgcolor: 'background.default',
                                borderRadius: 1,
                                ...provided.draggableProps.style,
                              }}
                            >
                              <Box
                                {...provided.dragHandleProps}
                                sx={{
                                  mr: 1,
                                  display: 'flex',
                                  alignItems: 'center',
                                  cursor: 'grab',
                                }}
                              >
                                <DragIcon color='action' />
                              </Box>
                              <Avatar
                                src={
                                  p.profile_path?.startsWith('http')
                                    ? p.profile_path
                                    : `https://image.tmdb.org/t/p/w92${p.profile_path}`
                                }
                                sx={{ mr: 1 }}
                              />
                              <Box sx={{ flexGrow: 1 }}>
                                <Typography variant='body2' fontWeight='bold'>
                                  {p.name || (p as any)._id}
                                </Typography>
                                <Typography
                                  variant='caption'
                                  color='text.secondary'
                                >
                                  Creator
                                </Typography>
                              </Box>
                              <IconButton
                                size='small'
                                color='error'
                                onClick={() => handleRemoveCrew(index)}
                              >
                                <DeleteIcon fontSize='small' />
                              </IconButton>
                            </Box>
                          )}
                        </Draggable>
                      );
                    })}
                    {provided.placeholder}
                  </Box>
                )}
              </Droppable>
            </Paper>
          </Grid>
        </Grid>
      </DragDropContext>

      <CreateActorModal
        open={createActorOpen}
        onClose={() => setCreateActorOpen(false)}
        onSuccess={() => {
          setCreateActorOpen(false);
          // Optionally refresh search logic or insert directly
        }}
      />
    </Box>
  );
};

export default SeriesCastCrewManager;
