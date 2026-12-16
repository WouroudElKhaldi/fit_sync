import { Module } from '@nestjs/common';
import { AppController } from './app.controller';

// Seeder
import { SeederService } from './seeder/seeder.service';

// Auth, shared tools
import { AuthModule } from './auth/auth.module';
import { CommonModule } from './common/common.module';

// User
import { UserController } from './user/user.controller';
import { UserService } from './user/user.service';

// Trainer Profile (marketplace)
import { TrainerProfileController } from './trainer-profile/trainer-profile.controller';
import { TrainerProfileService } from './trainer-profile/trainer-profile.service';

// Exercise Dictionary
import { ExerciseController } from './exercise/exercise.controller';
import { ExerciseService } from './exercise/exercise.service';
import { ExerciseAdminService } from './exercise/exercise-admin.service';

// Equipment
import { EquipmentController } from './equipment/equipment.controller';
import { EquipmentService } from './equipment/equipment.service';

// Muscle
import { MuscleController } from './muscle/muscle.controller';
import { MuscleService } from './muscle/muscle.service';

// Workout Plans
import { WorkoutController } from './workout/workout.controller';
import { WorkoutService } from './workout/workout.service';
import { WorkoutPlanAdminService } from './workout/workout-plan-admin.service';

// Sessions
import { SessionController } from './session/session.controller';
import { SessionService } from './session/session.service';

// Trainer CRM
import { TrainerController } from './trainer/trainer.controller';
import { TrainerService } from './trainer/trainer.service';

// Analysis
import { AnalysisController } from './analysis/analysis.controller';
import { AnalysisService } from './analysis/analysis.service';

// Biometrics
import { BiometricController } from './biometric/biometric.controller';
import { BiometricService } from './biometric/biometric.service';

// Messaging & Chat
import { MessageController } from './message/message.controller';
import { MessageService } from './message/message.service';
import { ChatGateway } from './message/chat.gateway';

// People, posts, challenges, files
import { SocialController } from './social/social.controller';
import { RelationsService } from './social/relations.service';
import { PeopleService } from './social/people.service';
import { PostsService } from './social/posts.service';
import { LeaderboardService } from './social/leaderboard.service';
import { ChallengesService } from './social/challenges.service';
import { FilesController } from './files/files.controller';
import { FilesService } from './files/files.service';

// Notifications
import { NotificationModule } from './notification/notification.module';
import { SupportModule } from './support/support.module';

@Module({
  imports: [CommonModule, AuthModule, NotificationModule, SupportModule],
  controllers: [
    AppController,
    UserController,
    TrainerProfileController,
    ExerciseController,
    EquipmentController,
    MuscleController,
    WorkoutController,
    SessionController,
    TrainerController,
    AnalysisController,
    BiometricController,
    MessageController,
    SocialController,
    FilesController,
  ],
  providers: [
    SeederService,
    UserService,
    TrainerProfileService,
    ExerciseService,
    ExerciseAdminService,
    EquipmentService,
    MuscleService,
    WorkoutService,
    WorkoutPlanAdminService,
    SessionService,
    TrainerService,
    AnalysisService,
    BiometricService,
    MessageService,
    ChatGateway,
    RelationsService,
    PeopleService,
    PostsService,
    LeaderboardService,
    ChallengesService,
    FilesService,
  ],
})
export class AppModule {}
