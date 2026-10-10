// test/dummy_data/dummy_objects.dart
import 'package:ditonton/data/models/movie_table.dart';
import 'package:ditonton/domain/entities/genre.dart';
import 'package:ditonton/domain/entities/movie.dart';
import 'package:ditonton/domain/entities/movie_detail.dart';

// TAMBAH IMPORT INI
import 'package:ditonton/domain/entities/tv.dart';
import 'package:ditonton/domain/entities/tv_detail.dart';
import 'package:ditonton/domain/entities/season.dart';
import 'package:ditonton/domain/entities/episode.dart';

// ======= MOVIE DUMMY (punya lu, biarin) =======
const testMovie = Movie(
  adult: false,
  backdropPath: '/muth4OYamXf41G2evdrLEg8d3om.jpg',
  genreIds: [14, 28],
  id: 557,
  originalTitle: 'Spider-Man',
  overview:
      'After being bitten by a genetically altered spider, nerdy high school student Peter Parker is endowed with amazing powers to become the Amazing superhero known as Spider-Man.',
  popularity: 60.441,
  posterPath: '/rweIrveL43TaxUN0akQEaAXL6x0.jpg',
  releaseDate: '2002-05-01',
  title: 'Spider-Man',
  video: false,
  voteAverage: 7.2,
  voteCount: 13507,
);

const testMovieList = <Movie>[testMovie];

const testMovieDetail = MovieDetail(
  adult: false,
  backdropPath: 'backdropPath',
  genres: [Genre(id: 1, name: 'Action')],
  id: 1,
  originalTitle: 'originalTitle',
  overview: 'overview',
  posterPath: 'posterPath',
  releaseDate: 'releaseDate',
  runtime: 120,
  title: 'title',
  voteAverage: 1,
  voteCount: 1,
);

const testWatchlistMovie = Movie.watchlist(
  id: 1,
  title: 'title',
  posterPath: 'posterPath',
  overview: 'overview',
);

const testMovieTable = MovieTable(
  id: 1,
  title: 'title',
  posterPath: 'posterPath',
  overview: 'overview',
);

const testMovieMap = <String, dynamic>{
  'id': 1,
  'overview': 'overview',
  'posterPath': 'posterPath',
  'title': 'title',
};

// ======= TV DUMMY (INI YANG LU BUTUHIN) =======

// Episode dummy (biar Season bisa kebentuk lengkap)
const testEpisode = Episode(
  airDate: '2020-01-01',
  episodeNumber: 1,
  id: 9001,
  name: 'Episode 1',
  overview: 'Episode overview',
  productionCode: 'PC-001',
  runtime: 45,
  seasonNumber: 1,
  showId: 1,
  stillPath: '/still.jpg',
  voteAverage: 7.5,
  voteCount: 100,
);

const testSeason = Season(
  airDate: '2020-01-01',
  episodeCount: 10,
  id: 8001,
  name: 'Season 1',
  overview: 'Season overview',
  posterPath: '/season.jpg',
  seasonNumber: 1,
  episodes: <Episode>[testEpisode],
);

// Dipakai untuk recommendation item (Tv)
const testTv = Tv(
  backdropPath: '/backdrop.jpg',
  firstAirDate: '2020-01-01',
  genreIds: <int>[1, 2, 3],
  id: 1,
  name: 'Test TV',
  originCountry: <String>['US'],
  originalLanguage: 'en',
  originalName: 'Test TV Original',
  overview: 'TV overview',
  popularity: 10.0,
  posterPath: '/poster.jpg',
  voteAverage: 8.0,
  voteCount: 1000,
);

const testTvList = <Tv>[testTv];

// Dipakai untuk TvDetailPage utama (TvDetail)
const testTvDetail = TvDetail(
  adult: false,
  backdropPath: '/backdrop.jpg',
  episodeRunTime: <int>[45],
  firstAirDate: '2020-01-01',
  genres: <Genre>[Genre(id: 1, name: 'Drama')],
  homepage: 'https://example.com',
  id: 1,
  inProduction: false,
  languages: <String>['en'],
  lastAirDate: '2020-12-31',
  name: 'Test TV Detail',
  numberOfEpisodes: 10,
  numberOfSeasons: 1,
  originCountry: <String>['US'],
  originalLanguage: 'en',
  originalName: 'Test TV Detail Original',
  overview: 'Detail overview',
  popularity: 10.0,
  posterPath: '/poster.jpg',
  seasons: <Season>[testSeason],
  status: 'Ended',
  tagline: 'Tagline',
  type: 'Scripted',
  voteAverage: 8.0,
  voteCount: 1000,
);
